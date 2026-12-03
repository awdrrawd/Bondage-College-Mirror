import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import log from "fancy-log";
import c from "ansi-colors";
import imagemin from "imagemin";
import imageminJpegtran from "imagemin-jpegtran";
import imageminOptipng from "imagemin-optipng";
import imageminSvgo from "imagemin-svgo";
import minimist from "minimist";
import prettyBytes from "pretty-bytes";
import { rimraf } from "rimraf";
import { table } from "table";

const require = createRequire(import.meta.url);
const execFileAsync = promisify(execFile);

const BASE_DIR = path.resolve(import.meta.dirname, "..", "..");
const CACHE_DIR = path.resolve(import.meta.dirname, ".imagemin-cache");
const LEDGER_PATH = path.join(CACHE_DIR, "ledger.json");
const FLUSH_EVERY = 50;
const IGNORE_DIRS = [
	"Assets/Female3DCG/BodyUpper/3DCGPose",
	"node_modules",
	"Tools",
];

const JPEGTRAN_OPTIONS = {};
const OPTIPNG_OPTIONS = { optimizationLevel: 5 };
const SVGO_OPTIONS = {
	multipass: true,
	plugins: [
		{ name: "removeViewBox" },
		{ name: "cleanupIDs" },
	],
};

const USAGE = `
Minify PNG, JPEG, and SVG assets, or check that added and modified images are already minified.

Usage:
  node Tools/Node/MinifyAssets.js [path...]
  node Tools/Node/MinifyAssets.js --check [--base <ref>] [path...]
  node Tools/Node/MinifyAssets.js --clean

With no paths, minify walks the repository (excluding ${IGNORE_DIRS.join(", ")}).
Paths may be image files or directories. Explicit paths are not subject to those exclusions.

--check minifies in memory and does not write files or update the ledger.
Without paths, it checks images added or modified between <base> and HEAD.
<base> defaults to CI_MERGE_REQUEST_DIFF_BASE_SHA, then origin/$GITHUB_BASE_REF.
Exit code 1 means at least one image would shrink.

--clean deletes the local minify ledger.
`.trim();

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
	return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {value is LedgerEntry}
 */
function isLedgerEntry(value) {
	return isRecord(value)
		&& typeof value.hash === "string"
		&& typeof value.size === "number"
		&& typeof value.mtimeNs === "string";
}

const plugins = [
	imageminJpegtran(JPEGTRAN_OPTIONS),
	imageminOptipng(OPTIPNG_OPTIONS),
	imageminSvgo(SVGO_OPTIONS),
];

/** @type {Promise<void>} */
let flushQueue = Promise.resolve();
let mutations = 0;
let flushedAt = 0;

/**
 * Package `exports` often hide `package.json`, so walk up from the resolved entry.
 * @param {string} name
 * @param {string} [fromFile]
 * @returns {string}
 */
function packageVersion(name, fromFile) {
	const entry = require.resolve(name, fromFile ? { paths: [path.dirname(fromFile)] } : undefined);
	let dir = path.dirname(entry);
	for (;;) {
		const pkgPath = path.join(dir, "package.json");
		try {
			const parsed = JSON.parse(readFileSync(pkgPath, "utf8"));
			if (isRecord(parsed) && parsed.name === name && typeof parsed.version === "string") {
				return parsed.version;
			}
		} catch (err) {
			if (/** @type {NodeJS.ErrnoException} */ (err).code !== "ENOENT") {
				throw err;
			}
		}
		const parent = path.dirname(dir);
		if (parent === dir) {
			throw new Error(`Could not resolve package version for ${name}`);
		}
		dir = parent;
	}
}

function optimizerFingerprint() {
	const jpegtran = require.resolve("imagemin-jpegtran");
	const optipng = require.resolve("imagemin-optipng");
	const svgo = require.resolve("imagemin-svgo");
	const payload = JSON.stringify({
		imagemin: packageVersion("imagemin"),
		jpegtran: packageVersion("imagemin-jpegtran"),
		jpegtranBin: packageVersion("jpegtran-bin", jpegtran),
		optipng: packageVersion("imagemin-optipng"),
		optipngBin: packageVersion("optipng-bin", optipng),
		svgo: packageVersion("svgo", svgo),
		imageminSvgo: packageVersion("imagemin-svgo"),
		jpegtranOptions: JPEGTRAN_OPTIONS,
		optipngOptions: OPTIPNG_OPTIONS,
		svgoOptions: SVGO_OPTIONS,
	});
	return crypto.createHash("sha256").update(payload).digest("hex");
}

/**
 * @param {string} abs
 * @returns {string}
 */
function ledgerKey(abs) {
	const rel = path.relative(BASE_DIR, abs);
	if (rel.startsWith("..") || path.isAbsolute(rel)) {
		return abs;
	}
	return rel.split(path.sep).join("/");
}

/**
 * @param {string} rel
 * @returns {boolean}
 */
function isExcluded(rel) {
	return IGNORE_DIRS.some((dir) => rel === dir || rel.startsWith(`${dir}/`));
}

/**
 * @param {string} file
 * @returns {ImageKind | null}
 */
function imageKind(file) {
	switch (path.extname(file).toLowerCase()) {
		case ".png":
			return "png";
		case ".jpg":
		case ".jpeg":
			return "jpg";
		case ".svg":
			return "svg";
		default:
			return null;
	}
}

/**
 * `mtimeNs` is only present when `stat` is called with `{ bigint: true }`.
 * Size is converted back to a number so the ledger stays JSON-safe.
 * @param {string} abs
 * @returns {Promise<{ size: number, mtimeNs: string }>}
 */
async function fileStamp(abs) {
	const stat = await fs.stat(abs, { bigint: true });
	return {
		size: Number(stat.size),
		mtimeNs: stat.mtimeNs.toString(),
	};
}

/**
 * @param {Buffer} contents
 * @returns {string}
 */
function hashContents(contents) {
	return crypto.createHash("sha256").update(contents).digest("hex");
}

/**
 * @returns {number}
 */
function concurrency() {
	return Math.max(1, Math.min(os.availableParallelism(), 8));
}

/**
 * @template T
 * @param {readonly T[]} items
 * @param {number} limit
 * @param {(item: T, index: number) => Promise<void>} fn
 */
async function mapPool(items, limit, fn) {
	if (items.length === 0) {
		return;
	}
	let next = 0;
	let failed = false;
	const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
		for (;;) {
			if (failed) {
				return;
			}
			const index = next;
			next += 1;
			if (index >= items.length) {
				return;
			}
			try {
				await fn(items[index], index);
			} catch (err) {
				failed = true;
				throw err;
			}
		}
	});
	await Promise.all(workers);
}

/**
 * @param {Ledger} ledger
 * @returns {string}
 */
function serializeLedger(ledger) {
	/** @type {Record<string, LedgerEntry>} */
	const files = {};
	for (const key of Object.keys(ledger.files).sort()) {
		files[key] = ledger.files[key];
	}
	return JSON.stringify({
		fingerprint: ledger.fingerprint,
		files,
		optimalHashes: [...ledger.optimal].sort(),
	});
}

/**
 * @param {Ledger} ledger
 * @returns {Promise<void>}
 */
function enqueueFlush(ledger) {
	const run = flushQueue.then(async () => {
		if (mutations === flushedAt) {
			return;
		}
		const body = serializeLedger(ledger);
		const generation = mutations;
		await fs.mkdir(CACHE_DIR, { recursive: true });
		const tmp = `${LEDGER_PATH}.tmp`;
		await fs.writeFile(tmp, body);
		await fs.rename(tmp, LEDGER_PATH);
		flushedAt = generation;
	});
	flushQueue = run.then(() => {}, () => {});
	return run;
}

/**
 * @param {Ledger} ledger
 * @param {boolean} force
 * @returns {Promise<void>}
 */
function noteMutation(ledger, force = false) {
	mutations += 1;
	if (force || mutations - flushedAt >= FLUSH_EVERY) {
		return enqueueFlush(ledger);
	}
	return Promise.resolve();
}

/**
 * @returns {Promise<Ledger>}
 */
async function loadLedger() {
	const fingerprint = optimizerFingerprint();
	/** @type {string[]} */
	let cacheEntries = [];
	try {
		cacheEntries = await fs.readdir(CACHE_DIR);
	} catch (err) {
		if (/** @type {NodeJS.ErrnoException} */ (err).code !== "ENOENT") {
			throw err;
		}
	}
	const stale = cacheEntries.filter((name) => name !== "ledger.json" && name !== "ledger.json.tmp");
	if (stale.length > 0) {
		log(c.yellow(
			`Found unused files in ${CACHE_DIR}. The minify cache no longer stores image bytes. `
			+ "Run npm run assets:clean to delete them.",
		));
	}

	try {
		const raw = await fs.readFile(LEDGER_PATH, "utf8");
		const parsed = JSON.parse(raw);
		if (!isRecord(parsed) || parsed.fingerprint !== fingerprint || !isRecord(parsed.files)) {
			throw false;
		}
		/** @type {string[]} */
		const hashes = [];
		if (Array.isArray(parsed.optimalHashes)) {
			for (const hash of parsed.optimalHashes) {
				if (typeof hash === "string") {
					hashes.push(hash);
				}
			}
		}
		const optimal = new Set(hashes);
		/** @type {Record<string, LedgerEntry>} */
		const files = {};
		for (const [key, entry] of Object.entries(parsed.files)) {
			if (!isLedgerEntry(entry)) {
				continue;
			}
			files[key] = entry;
			optimal.add(entry.hash);
		}
		return { fingerprint, files, optimal };
	} catch (err) {
		if (err === false) {
			log(c.yellow("Optimizer settings changed; ignoring the previous minify ledger."));
		} else if (/** @type {NodeJS.ErrnoException} */ (err).code === "ENOENT") {
			// No ledger file; start fresh.
		} else {
			log(c.yellow(`Could not read the minify ledger (${/** @type {Error} */ (err).message}); starting fresh.`));
		}
		return { fingerprint, files: {}, optimal: new Set() };
	}
}

/**
 * @param {string} dir
 * @param {string[]} files
 * @param {boolean} applyExclusions
 */
async function walk(dir, files, applyExclusions) {
	const entries = await fs.readdir(dir, { withFileTypes: true });
	for (const entry of entries) {
		if (entry.name === ".git") {
			continue;
		}
		const abs = path.join(dir, entry.name);
		const rel = ledgerKey(abs);
		if (entry.isDirectory()) {
			if (applyExclusions && isExcluded(rel)) {
				continue;
			}
			await walk(abs, files, applyExclusions);
		} else if (entry.isFile() && imageKind(abs) && !(applyExclusions && isExcluded(rel))) {
			files.push(abs);
		}
	}
}

/**
 * @param {readonly string[]} args
 * @param {boolean} applyExclusions
 * @returns {Promise<string[]>}
 */
async function collectPaths(args, applyExclusions) {
	/** @type {string[]} */
	const files = [];
	if (args.length === 0) {
		await walk(BASE_DIR, files, true);
		return [...new Set(files)].sort();
	}

	for (const arg of args) {
		const abs = path.resolve(process.cwd(), arg);
		/** @type {import("node:fs").Stats} */
		let stat;
		try {
			stat = await fs.stat(abs);
		} catch {
			throw new Error(`Path not found: ${arg}`);
		}
		if (stat.isDirectory()) {
			await walk(abs, files, applyExclusions);
		} else if (stat.isFile()) {
			if (!imageKind(abs)) {
				log(c.yellow(`Skipping non-image path ${arg}`));
			} else if (!applyExclusions || !isExcluded(ledgerKey(abs))) {
				files.push(abs);
			}
		}
	}
	return [...new Set(files)].sort();
}

/**
 * @param {string | undefined} baseArg
 * @returns {string | null}
 */
function resolveBase(baseArg) {
	if (typeof baseArg === "string" && baseArg.length > 0) {
		return baseArg;
	}
	if (process.env.CI_MERGE_REQUEST_DIFF_BASE_SHA) {
		return process.env.CI_MERGE_REQUEST_DIFF_BASE_SHA;
	}
	if (process.env.GITHUB_BASE_REF) {
		return `origin/${process.env.GITHUB_BASE_REF}`;
	}
	return null;
}

/**
 * A full SHA is already the merge base, so compare that tree to HEAD directly.
 * That still works when CI has fetched the commit into a shallow clone.
 * Branch names use the three-dot form, which ignores commits added on the base branch.
 * @param {string} base
 * @returns {string[]}
 */
function diffRevisions(base) {
	if (/^[0-9a-f]{40}$/i.test(base)) {
		return [base, "HEAD"];
	}
	return [`${base}...HEAD`];
}

/**
 * @param {string} base
 * @returns {Promise<string[]>}
 */
async function changedImages(base) {
	const { stdout } = await execFileAsync("git", [
		"-C",
		BASE_DIR,
		"diff",
		"-z",
		"--name-only",
		"--diff-filter=AM",
		"--relative",
		...diffRevisions(base),
	], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
	return stdout.split("\0").filter((rel) => {
		if (!rel || !imageKind(rel)) {
			return false;
		}
		return !isExcluded(rel.split(path.sep).join("/"));
	}).map((rel) => path.resolve(BASE_DIR, rel));
}

/**
 * @returns {Record<ImageKind, SizeBucket>}
 */
function emptyStats() {
	return {
		png: { before: 0, after: 0, count: 0 },
		jpg: { before: 0, after: 0, count: 0 },
		svg: { before: 0, after: 0, count: 0 },
	};
}

/**
 * @param {number} before
 * @param {number} after
 */
function ragColor(before, after) {
	if (after < before) {
		return c.green;
	}
	if (after > before) {
		return c.red;
	}
	return c.yellow;
}

/**
 * @param {string} label
 * @param {SizeBucket} bucket
 */
function reportRow(label, bucket) {
	const color = ragColor(bucket.before, bucket.after);
	const reduction = bucket.before - bucket.after;
	const percentage = bucket.before !== 0 ? 100 * reduction / bucket.before : 0;
	return [
		label,
		prettyBytes(bucket.before),
		prettyBytes(bucket.after),
		color(prettyBytes(bucket.after - bucket.before, { signed: true })),
		color(`${percentage.toFixed(2)}%`),
	];
}

/**
 * @param {Record<ImageKind, SizeBucket>} stats
 */
function report(stats) {
	const total = {
		before: stats.png.before + stats.jpg.before + stats.svg.before,
		after: stats.png.after + stats.jpg.after + stats.svg.after,
		count: stats.png.count + stats.jpg.count + stats.svg.count,
	};
	log("");
	log(c.cyan("Image minification report"));
	log("--------------------------------");
	/** @param {number} count */
	const countLabel = (count) => `${count} ${count === 1 ? "file" : "files"}`;
	log(`PNG:\t${countLabel(stats.png.count)}`);
	log(`JPG:\t${countLabel(stats.jpg.count)}`);
	log(`SVG:\t${countLabel(stats.svg.count)}`);
	log(`Total:\t${countLabel(total.count)}`);
	const lines = table([
		["File Type", "Size before", "Size after", "Difference", "Percentage reduction"].map((cell) => c.cyan(cell)),
		reportRow("PNG", stats.png),
		reportRow("JPG", stats.jpg),
		reportRow("SVG", stats.svg),
		reportRow("Total", total),
	]).split("\n");
	for (const line of lines) {
		log(line);
	}
}

/**
 * @param {readonly string[]} files
 */
async function minifyFiles(files) {
	const ledger = await loadLedger();
	const stats = emptyStats();
	let written = 0;
	let unchanged = 0;
	let done = 0;
	const total = files.length;
	const noun = total === 1 ? "image" : "images";
	log(c.cyan(`Minifying ${total} ${noun} with concurrency ${Math.min(concurrency(), Math.max(total, 1))}.`));

	try {
		await mapPool(files, concurrency(), async (abs) => {
			const kind = imageKind(abs);
			if (!kind) {
				return;
			}
			const stamp = await fileStamp(abs);
			const key = ledgerKey(abs);
			const bucket = stats[kind];
			bucket.count += 1;
			bucket.before += stamp.size;
			bucket.after += stamp.size;

			const cached = ledger.files[key];
			if (cached && cached.size === stamp.size && cached.mtimeNs === stamp.mtimeNs) {
				unchanged += 1;
			} else {
				const input = await fs.readFile(abs);
				const hash = hashContents(input);
				if (ledger.optimal.has(hash)) {
					ledger.files[key] = { size: stamp.size, mtimeNs: stamp.mtimeNs, hash };
					await noteMutation(ledger);
					unchanged += 1;
				} else {
					let output;
					try {
						output = await imagemin.buffer(input, { plugins });
					} catch (err) {
						const detail = err instanceof Error ? err.message : String(err);
						throw new Error(`Failed to minify ${key}: ${detail}`, { cause: err });
					}
					if (output.byteLength < input.length) {
						await fs.writeFile(abs, output);
						const writtenStamp = await fileStamp(abs);
						const newHash = hashContents(Buffer.from(output));
						ledger.files[key] = { size: writtenStamp.size, mtimeNs: writtenStamp.mtimeNs, hash: newHash };
						ledger.optimal.add(newHash);
						bucket.after -= input.length - output.byteLength;
						written += 1;
						log(`${key}: ${prettyBytes(input.length)} -> ${prettyBytes(output.byteLength)}`);
					} else {
						if (output.byteLength > input.length) {
							log(`Omitting "${c.magenta(key)}": size after minification is greater than original size.`);
						}
						ledger.files[key] = { size: stamp.size, mtimeNs: stamp.mtimeNs, hash };
						ledger.optimal.add(hash);
						unchanged += 1;
					}
					await noteMutation(ledger);
				}
			}

			done += 1;
			if (done % 500 === 0 || done === total) {
				log(`Processed ${done}/${total} (${written} written, ${unchanged} unchanged)`);
			}
		});
	} finally {
		await enqueueFlush(ledger);
	}

	report(stats);
}

/**
 * @typedef {{ file: string, before: number, after: number }} ShrinkWarning
 */

/**
 * @param {readonly string[]} files
 * @returns {Promise<ShrinkWarning[]>}
 */
async function checkFiles(files) {
	/** @type {ShrinkWarning[]} */
	const warnings = [];
	const noun = files.length === 1 ? "image" : "images";
	log(c.cyan(`Checking ${files.length} ${noun} with concurrency ${Math.min(concurrency(), Math.max(files.length, 1))}.`));
	await mapPool(files, concurrency(), async (abs) => {
		let input;
		try {
			input = await fs.readFile(abs);
		} catch (err) {
			if (/** @type {NodeJS.ErrnoException} */ (err).code === "ENOENT") {
				log(c.yellow(`Skipping missing file ${ledgerKey(abs)}`));
				return;
			}
			throw err;
		}
		let output;
		try {
			output = await imagemin.buffer(input, { plugins });
		} catch (err) {
			const detail = err instanceof Error ? err.message : String(err);
			throw new Error(`Failed to minify ${ledgerKey(abs)}: ${detail}`, { cause: err });
		}
		if (output.byteLength < input.length) {
			const warning = { file: ledgerKey(abs), before: input.length, after: output.byteLength };
			warnings.push(warning);
			const reduction = input.length - output.byteLength;
			const percentage = 100 * reduction / input.length;
			log(c.yellow(
				`Unminified ${warning.file}: ${prettyBytes(warning.before)} -> ${prettyBytes(warning.after)} `
				+ `(${percentage.toFixed(2)}% smaller)`,
			));
		}
	});
	return warnings;
}

/**
 * @param {readonly string[]} pathArgs
 */
async function minify(pathArgs) {
	const files = await collectPaths(pathArgs, pathArgs.length === 0);
	if (files.length === 0) {
		log("No images to minify.");
		return;
	}
	await minifyFiles(files);
}

/**
 * @param {readonly string[]} pathArgs
 * @param {string | undefined} baseArg
 */
async function check(pathArgs, baseArg) {
	/** @type {string[]} */
	let files;
	if (pathArgs.length > 0) {
		files = await collectPaths(pathArgs, false);
		if (files.length === 0) {
			throw new Error("No images found in the given paths.");
		}
	} else {
		const base = resolveBase(baseArg);
		if (!base) {
			throw new Error(
				"Pass --base <ref>, or set CI_MERGE_REQUEST_DIFF_BASE_SHA / GITHUB_BASE_REF, to choose which added and modified images to check.\n\n"
				+ USAGE,
			);
		}
		log(`Checking images added or modified since ${base}`);
		try {
			files = await changedImages(base);
		} catch (err) {
			const stderr = typeof err === "object" && err !== null && "stderr" in err ? String(err.stderr ?? "") : "";
			const detail = stderr.trim();
			throw new Error(`git diff failed for base "${base}".${detail ? `\n${detail}` : ""}`, { cause: err });
		}
		if (files.length === 0) {
			log("No added or modified images to check.");
			return;
		}
	}

	const warnings = await checkFiles(files);
	if (warnings.length === 0) {
		log(c.green("All checked images are already minified."));
		return;
	}
	const saved = warnings.reduce((sum, warning) => sum + (warning.before - warning.after), 0);
	log(c.yellow(`${warnings.length} image(s) can be minified further (${prettyBytes(saved)}).`));
	process.exitCode = 1;
}

async function clean() {
	await rimraf(CACHE_DIR);
	log(`Removed ${CACHE_DIR}`);
}

async function main() {
	const argv = minimist(process.argv.slice(2), {
		boolean: ["check", "clean", "help"],
		string: ["base"],
		alias: { h: "help" },
	});
	const pathArgs = argv._.map((value) => String(value));
	const unknown = Object.keys(argv).filter((key) => !["_", "check", "clean", "help", "base", "h"].includes(key));
	if (unknown.length > 0) {
		throw new Error(`Unknown arguments: ${unknown.join(", ")}\n\n${USAGE}`);
	}
	if (argv.help) {
		log(USAGE);
		return;
	}
	if (argv.clean) {
		if (argv.check || pathArgs.length > 0 || argv.base) {
			throw new Error(`--clean does not take paths or other options.\n\n${USAGE}`);
		}
		await clean();
		return;
	}
	if (argv.base && !argv.check) {
		throw new Error(`--base is only valid with --check.\n\n${USAGE}`);
	}
	if (argv.check) {
		await check(pathArgs, argv.base);
		return;
	}
	await minify(pathArgs);
}

main().catch((err) => {
	if (err instanceof Error && err.cause) {
		console.error(err.stack);
	} else {
		console.error(err instanceof Error ? err.message : err);
	}
	process.exitCode = 1;
});
