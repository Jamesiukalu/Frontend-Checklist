import fs from 'node:fs';
import path from 'node:path';
import {finished} from 'node:stream/promises';
import {createRequire} from 'node:module';

import gulp from 'gulp';
import gulpIf from 'gulp-if';
import plumber from 'gulp-plumber';
import rename from 'gulp-rename';
import cached from 'gulp-cached';

import * as dartSass from 'sass';
import gulpSass from 'gulp-sass';
import postcss from 'gulp-postcss';
import autoprefixer from 'autoprefixer';
import cssnano from 'cssnano';
import sortMediaQueries from 'postcss-sort-media-queries';
import Beasties from 'beasties';
import {Transform} from 'node:stream';

import pug from 'gulp-pug';
import pugRenderer from 'pug';
import data from 'gulp-data';
import {minify as minifyHtml} from 'html-minifier-terser';

import webpack from 'webpack';
import webpackStream from 'webpack-stream';

import sharp from 'sharp';
import {optimize as optimizeSvg} from 'svgo';

import browserSyncLib from 'browser-sync';
import modernizr from 'modernizr';
import {deleteAsync} from 'del';
import yargs from 'yargs';
import {hideBin} from 'yargs/helpers';

const require = createRequire(import.meta.url);
const webpackConfig = require('./webpack.config.js');
const modernizrConfig = require('./modernizr-config.json');

const sass = gulpSass(dartSass);
const browserSync = browserSyncLib.create();
const argv = yargs(hideBin(process.argv)).argv;

// ========================================
// VARIABLES
// ========================================

const dataFolder = './data';

const langs = fs
  .readdirSync(dataFolder)
  .filter(file => fs.statSync(path.join(dataFolder, file)).isDirectory());

const lang = argv.l === undefined ? 'en' : argv.l; // Default language

const dirs = {
  src: 'src',
  dest: 'dist',
};

const sassPaths = {
  src: `${dirs.src}/styles/main.scss`,
  dest: `${dirs.dest}/styles/`,
};

const isDevelopment =
  !process.env.NODE_ENV || process.env.NODE_ENV === 'development';

// Only keep the process alive on errors while watching; builds must fail
const isWatching = !argv._.length || argv._.includes('dev');

const onError = function onError(error) {
  console.error(error.toString());
  this.emit('end');
};

const plumberOptions = {errorHandler: isWatching ? onError : false};

// Query-string version so browsers never reuse CSS/JS from an older build
const ASSET_VERSION = Date.now().toString(36);

const loadProjectData = l => ({
  ...JSON.parse(fs.readFileSync(`./data/${l}/_project.json`, 'utf8')),
  ASSET_VERSION,
});

// Waits for every stream so the gulp task only completes once all are written
const allStreams = streams => Promise.all(streams.map(s => finished(s)));

// Wraps an async (file) => Buffer function as a vinyl transform stream
const mapContents = fn =>
  new Transform({
    objectMode: true,
    async transform(file, _enc, cb) {
      try {
        if (file.isBuffer()) file.contents = await fn(file);
        cb(null, file);
      } catch (error) {
        cb(error);
      }
    },
  });

// ========================================
// PUG / HTML
// ========================================

export function compilePug() {
  return gulp
    .src(`${dirs.src}/views/index-${lang}.pug`)
    .pipe(plumber(plumberOptions))
    .pipe(data(() => loadProjectData(lang)))
    .pipe(pug({locals: {}, pretty: true}))
    .pipe(rename({basename: 'index'}))
    .pipe(gulp.dest(dirs.dest))
    .pipe(browserSync.stream());
}

// The audit page shares one template across languages; output is /audit and /<lang>/audit
export function compileAuditPug() {
  return gulp
    .src(`${dirs.src}/views/audit.pug`)
    .pipe(plumber(plumberOptions))
    .pipe(data(() => loadProjectData(lang)))
    .pipe(pug({locals: {}, pretty: true}))
    .pipe(rename({basename: 'index'}))
    .pipe(
      gulp.dest(
        lang === 'en' ? `${dirs.dest}/audit` : `${dirs.dest}/${lang}/audit`,
      ),
    )
    .pipe(browserSync.stream());
}

export function compileAllPug() {
  return allStreams(
    langs.map(l =>
      gulp
        .src(`${dirs.src}/views/index-${l}.pug`)
        .pipe(data(() => loadProjectData(l)))
        .pipe(pug({locals: {}, pretty: true}))
        .pipe(gulp.dest(dirs.dest)),
    ),
  );
}

export function compileAllAuditPug() {
  return allStreams(
    langs.map(l =>
      gulp
        .src(`${dirs.src}/views/audit.pug`)
        .pipe(data(() => loadProjectData(l)))
        .pipe(pug({locals: {}, pretty: true}))
        .pipe(rename({basename: 'index'}))
        .pipe(
          gulp.dest(
            l === 'en' ? `${dirs.dest}/audit` : `${dirs.dest}/${l}/audit`,
          ),
        ),
    ),
  );
}

// Terms and contact pages share the audit page's one-template pattern;
// output is /terms, /contact and /fr/terms, /fr/contact
export function compileTermsPug() {
  return gulp
    .src(`${dirs.src}/views/terms.pug`)
    .pipe(plumber(plumberOptions))
    .pipe(data(() => loadProjectData(lang)))
    .pipe(pug({locals: {}, pretty: true}))
    .pipe(rename({basename: 'index'}))
    .pipe(
      gulp.dest(
        lang === 'en' ? `${dirs.dest}/terms` : `${dirs.dest}/${lang}/terms`,
      ),
    )
    .pipe(browserSync.stream());
}

export function compileContactPug() {
  return gulp
    .src(`${dirs.src}/views/contact.pug`)
    .pipe(plumber(plumberOptions))
    .pipe(data(() => loadProjectData(lang)))
    .pipe(pug({locals: {}, pretty: true}))
    .pipe(rename({basename: 'index'}))
    .pipe(
      gulp.dest(
        lang === 'en'
          ? `${dirs.dest}/contact`
          : `${dirs.dest}/${lang}/contact`,
      ),
    )
    .pipe(browserSync.stream());
}

export function compileAllTermsPug() {
  return allStreams(
    langs.map(l =>
      gulp
        .src(`${dirs.src}/views/terms.pug`)
        .pipe(data(() => loadProjectData(l)))
        .pipe(pug({locals: {}, pretty: true}))
        .pipe(rename({basename: 'index'}))
        .pipe(
          gulp.dest(
            l === 'en' ? `${dirs.dest}/terms` : `${dirs.dest}/${l}/terms`,
          ),
        ),
    ),
  );
}

export function compilePrivacyPug() {
  return gulp
    .src(`${dirs.src}/views/privacy.pug`)
    .pipe(plumber(plumberOptions))
    .pipe(data(() => loadProjectData(lang)))
    .pipe(pug({locals: {}, pretty: true}))
    .pipe(rename({basename: 'index'}))
    .pipe(
      gulp.dest(
        lang === 'en' ? `${dirs.dest}/privacy` : `${dirs.dest}/${lang}/privacy`,
      ),
    )
    .pipe(browserSync.stream());
}

export function compileAllContactPug() {
  return allStreams(
    langs.map(l =>
      gulp
        .src(`${dirs.src}/views/contact.pug`)
        .pipe(data(() => loadProjectData(l)))
        .pipe(pug({locals: {}, pretty: true}))
        .pipe(rename({basename: 'index'}))
        .pipe(
          gulp.dest(
            l === 'en' ? `${dirs.dest}/contact` : `${dirs.dest}/${l}/contact`,
          ),
        ),
    ),
  );
}

export function compileAllPrivacyPug() {
  return allStreams(
    langs.map(l =>
      gulp
        .src(`${dirs.src}/views/privacy.pug`)
        .pipe(data(() => loadProjectData(l)))
        .pipe(pug({locals: {}, pretty: true}))
        .pipe(rename({basename: 'index'}))
        .pipe(
          gulp.dest(
            l === 'en' ? `${dirs.dest}/privacy` : `${dirs.dest}/${l}/privacy`,
          ),
        ),
    ),
  );
}

export function compileMcpPug() {
  return allStreams(
    langs.map(language =>
      gulp
        .src(`${dirs.src}/views/mcp.pug`)
        .pipe(plumber(plumberOptions))
        .pipe(data(() => loadProjectData(language)))
        .pipe(pug({locals: {}, pretty: true}))
        .pipe(rename({basename: 'index'}))
        .pipe(
          gulp.dest(
            language === 'en' ? `${dirs.dest}/mcp` : `${dirs.dest}/${language}/mcp`,
          ),
        ),
    ),
  );
}

// Sections, in display order — must match src/views/index-en.pug and
// src/views/index-fr.pug. Each section is also compiled to a standalone
// HTML fragment (dist/sections/<lang>/<section>.html) so the homepage can
// load sections on demand instead of rendering all 400 items up front.
const SECTIONS = [
  ['head', 'Head'],
  ['html', 'HTML'],
  ['webfonts', 'Webfonts'],
  ['css', 'CSS'],
  ['javascript', 'JavaScript'],
  ['images', 'Images'],
  ['accessibility', 'Accessibility'],
  ['performance', 'Performance'],
  ['seo', 'SEO'],
  ['security', 'Security'],
  ['privacy', 'Privacy'],
  ['testing', 'Testing'],
  ['i18n', 'i18n'],
];

export async function compileSectionFragments() {
  for (const l of langs) {
    const data = loadProjectData(l);
    for (const [sectionIndex, [sectionKey, sectionTitle]] of SECTIONS.entries()) {
      const html = pugRenderer.renderFile(
        `${dirs.src}/views/section-fragment.pug`,
        {
          ...data,
          sectionKey,
          sectionTitle,
          sectionIndex,
        },
      );
      const outDir = `${dirs.dest}/sections/${l}`;
      fs.mkdirSync(outDir, {recursive: true});
      fs.writeFileSync(
        `${outDir}/${sectionKey}.html`,
        await minifyPage(html),
      );
    }
  }
}

// ========================================
// CSS
// ========================================

export function compileStyles() {
  const sassStream = sass.sync({
    // Legacy SCSS relies on @import and slash division
    silenceDeprecations: ['import', 'global-builtin', 'slash-div'],
    quietDeps: true,
  });
  if (isWatching) sassStream.on('error', sass.logError);

  return gulp
    .src(sassPaths.src, {sourcemaps: isDevelopment})
    .pipe(plumber(plumberOptions))
    .pipe(sassStream)
    .pipe(postcss([autoprefixer(), sortMediaQueries(), cssnano()]))
    .pipe(rename({suffix: '.min'}))
    .pipe(gulp.dest(sassPaths.dest, {sourcemaps: isDevelopment ? '.' : false}))
    .pipe(browserSync.stream());
}

// Inline the CSS the page needs and keep a normal stylesheet link.
// preload: 'swap' made Beasties emit an onload handler (tripping the
// no-inline-JS check) and wrapped the inlined CSS in <noscript> when the
// source used the preload pattern; preload: false still inlines the
// critical CSS into a real <style> in <head>.
const beasties = new Beasties({
  path: dirs.dest,
  publicPath: '/',
  preload: false,
  logLevel: 'warn',
});

const minifyPage = html =>
  minifyHtml(html, {collapseWhitespace: true, removeComments: true});

export function criticalCss() {
  // Inline critical CSS and minify one built HTML file, in place.
  const processHtml = (src, dest) =>
    gulp
      .src(src)
      .pipe(
        mapContents(async file =>
          Buffer.from(
            await minifyPage(
              await beasties.process(file.contents.toString()),
            ),
          ),
        ),
      )
      .pipe(gulp.dest(dest));

  return allStreams([
    ...langs.map(l =>
      processHtml(
        `${dirs.dest}/${l === 'en' ? '' : `${l}/`}audit/index.html`,
        `${dirs.dest}/${l === 'en' ? '' : `${l}/`}audit`,
      ),
    ),
    ...langs.map(l =>
      gulp
        .src(`${dirs.dest}/index-${l}.html`)
        .pipe(
          mapContents(async file =>
            Buffer.from(
              await minifyPage(
                await beasties.process(file.contents.toString()),
              ),
            ),
          ),
        )
        .pipe(rename({basename: 'index'}))
        .pipe(gulp.dest(l === 'en' ? dirs.dest : `${dirs.dest}/${l}`)),
    ),
    // Terms, Contact and Privacy pages get the same post-processing as the home
    // and audit pages — they were compiled but never passed through
    // criticalCss(), so they shipped without inlined critical CSS and
    // without HTML minification.
    ...['terms', 'contact', 'privacy', 'mcp'].flatMap(page =>
      langs.map(l =>
        processHtml(
          `${dirs.dest}/${l === 'en' ? '' : `${l}/`}${page}/index.html`,
          `${dirs.dest}/${l === 'en' ? '' : `${l}/`}${page}`,
        ),
      ),
    ),
  ]);
}

// ========================================
// JAVASCRIPT
// ========================================

export function webpackScripts() {
  return gulp
    .src(`${dirs.src}/scripts/main.js`)
    .pipe(plumber(plumberOptions))
    .pipe(webpackStream(webpackConfig, webpack))
    .pipe(gulp.dest(`${dirs.dest}/scripts/`))
    .pipe(browserSync.stream());
}

// ========================================
// IMAGES
// ========================================

const optimizeImage = async file => {
  const ext = path.extname(file.path).toLowerCase();
  const input = file.contents;
  switch (ext) {
    case '.webp':
      return sharp(input).webp({quality: 70}).toBuffer();
    case '.jpg':
    case '.jpeg':
      return sharp(input).jpeg({mozjpeg: true, progressive: true}).toBuffer();
    case '.png':
      return sharp(input).png({compressionLevel: 9, effort: 10}).toBuffer();
    case '.svg':
      return Buffer.from(optimizeSvg(input.toString(), {path: file.path}).data);
    default:
      return input;
  }
};

// Keeps the original when optimizing would make the file larger
const smallest = fn => async file => {
  const optimized = await fn(file);
  return optimized.length < file.contents.length ? optimized : file.contents;
};

export function compressWebp() {
  return gulp
    .src(`${dirs.src}/img/**/*.webp`, {encoding: false})
    .pipe(mapContents(smallest(optimizeImage)))
    .pipe(gulp.dest(`${dirs.dest}/img/`));
}

// 1x/2x WebP + JPEG variants of the brand logo, derived at build time from
// the 500px source so no extra binaries are committed. The audit page
// references them in <picture> (WebP first, JPEG fallback) with srcset, so
// the logo ships modern formats, responsive sizes and a 2x retina source.
export async function brandLogo() {
  const src = await fs.promises.readFile(
    `${dirs.src}/img/brand/shinning-tech.jpg`,
  );
  await fs.promises.mkdir(`${dirs.dest}/img/brand`, {recursive: true});
  for (const px of [44, 88]) {
    const resized = sharp(src).resize(px, px);
    await resized
      .clone()
      .webp({quality: 80})
      .toFile(`${dirs.dest}/img/brand/shinning-tech-${px}.webp`);
    await resized
      .clone()
      .jpeg({quality: 82, mozjpeg: true})
      .toFile(`${dirs.dest}/img/brand/shinning-tech-${px}.jpg`);
  }
}

export const compressImages = gulp.series(compressWebp, function images() {
  return gulp
    .src(`${dirs.src}/img/**/*.{jpg,png,svg}`, {encoding: false})
    .pipe(cached('images'))
    .pipe(mapContents(smallest(optimizeImage)))
    .pipe(gulp.dest(`${dirs.dest}/img/`));
});

// ========================================
// SERVER
// ========================================

export function serve(done) {
  browserSync.init({
    server: {
      baseDir: './dist',
      index: 'index.html',
      serveStaticOptions: {extensions: ['html']},
    },
    // Mirror the Vercel function locally so the audit page works in dev
    middleware: [
      (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');

        if (url.pathname !== '/api/audit') return next();
        res.status = code => {
          res.statusCode = code;
          return res;
        };
        res.json = body => {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
        };
        req.query = Object.fromEntries(url.searchParams);
        return require('./api/audit.js')(req, res);
      },
    ],
    notify: false,
    open: true,
  });
  done();
}

// ========================================
// MISC
// ========================================

const cdnFiles = [
  '/scripts/app.bundle.js',
  '/styles/main.min.css',
  '/favicon-32x32.png',
  '/favicon-16x16.png',
  '/apple-touch-icon.png',
  '/browserconfig.xml',
  '/service-worker.js',
  '/safari-pinned-tab.svg',
  '/manifest.json',
  '/img/social/facebook-banner.jpg',
  '/img/logos/logo-front-end-checklist.jpg',
  '/img/logos/logo-front-end-checklist.webp',
];

const escapeRegExp = str => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Rewrites asset URLs to a CDN. Opt in with CDN_BASE (e.g. //cdn.example.com)
export function cdn(done) {
  const base = process.env.CDN_BASE;
  if (!base) return done();

  const pattern = new RegExp(
    `(=\\s*["'])(${cdnFiles.map(escapeRegExp).join('|')})(?=["'?#])`,
    'g',
  );

  return allStreams(
    langs.map(l =>
      gulp
        .src(`./dist/index-${l}.html`)
        .pipe(
          mapContents(async file =>
            Buffer.from(
              file.contents.toString().replace(pattern, `$1${base}$2`),
            ),
          ),
        )
        .pipe(gulp.dest(dirs.dest)),
    ),
  );
}

export const cleanDist = () => deleteAsync(['./dist'], {force: true});

// Merges JSON files into one object keyed by file name (without extension)
const concatJson = files =>
  files.reduce((acc, file) => {
    acc[path.basename(file, '.json')] = JSON.parse(
      fs.readFileSync(file, 'utf8'),
    );
    return acc;
  }, {});

const jsonFilesIn = dir =>
  fs
    .readdirSync(dir)
    .filter(f => f.endsWith('.json'))
    .sort()
    .map(f => path.join(dir, f));

function rebuildJson(l) {
  const base = `./data/${l}`;
  fs.writeFileSync(
    `${base}/_items.json`,
    JSON.stringify(concatJson(jsonFilesIn(`${base}/items`))),
  );
  fs.writeFileSync(
    `${base}/_project.json`,
    JSON.stringify(
      concatJson([`${base}/_items.json`, ...jsonFilesIn(`${base}/project`)]),
    ),
  );
}

export function jsonRebuild(done) {
  rebuildJson(lang);
  browserSync.reload();
  done();
}

export function jsonRebuildAll(done) {
  langs.forEach(rebuildJson);
  done();
}

// Static, CORS-friendly JSON API: /api/checklist.<lang>.json
export function apiBuild(done) {
  fs.mkdirSync(`${dirs.dest}/api`, {recursive: true});
  langs.forEach(l => {
    const items = JSON.parse(
      fs.readFileSync(`./data/${l}/_items.json`, 'utf8'),
    );
    const sections = Object.entries(items).map(([section, list]) => ({
      id: section,
      count: list.length,
      items: list,
    }));
    fs.writeFileSync(
      `${dirs.dest}/api/checklist.${l}.json`,
      JSON.stringify({
        language: l,
        total: sections.reduce((n, s) => n + s.count, 0),
        sections,
      }),
    );
  });
  done();
}

export function copy() {
  return gulp
    .src(
      [
        `${dirs.src}/*.*`,
        `${dirs.src}/_headers`,
        `!${dirs.src}/modernizr-custom.min.js`,
      ],
      {dot: true, encoding: false},
    )
    .pipe(gulp.dest(dirs.dest));
}

export function modernizrBuild(done) {
  modernizr.build(modernizrConfig, code => {
    fs.writeFile(`${dirs.src}/modernizr-custom.min.js`, code, done);
  });
}

// ========================================
// TASKS
// ========================================

export function watch() {
  gulp.watch(`${dirs.src}/styles/**/*.scss`, compileStyles);
  gulp.watch(
    `${dirs.src}/views/**/*.pug`,
    gulp.parallel(
      compilePug,
      compileAuditPug,
      compileTermsPug,
      compileContactPug,
      compilePrivacyPug,
      compileMcpPug,
      compileSectionFragments,
    ),
  );
  gulp.watch(
    [`./data/${lang}/items/*.json`, `./data/${lang}/project/*.json`],
    gulp.series(
      jsonRebuild,
      gulp.parallel(
        compilePug,
        compileAuditPug,
        compileTermsPug,
        compileContactPug,
        compilePrivacyPug,
        compileMcpPug,
      ),
    ),
  );
  gulp.watch(`${dirs.src}/img/**/*`, gulp.parallel(compressImages, brandLogo));
  gulp.watch(`${dirs.src}/scripts/**/*.js`, webpackScripts);
}

export const dev = gulp.series(
  jsonRebuild,
  gulp.parallel(
    apiBuild,
    compilePug,
    compileAuditPug,
    compileTermsPug,
    compileContactPug,
    compilePrivacyPug,
    compileMcpPug,
    compileSectionFragments,
    compileStyles,
    compressImages,
    brandLogo,
    webpackScripts,
  ),
  serve,
  watch,
);

export const build = gulp.series(
  gulp.parallel(cleanDist, jsonRebuildAll, modernizrBuild),
  gulp.parallel(
    compileAllPug,
    compileAllAuditPug,
    compileAllTermsPug,
    compileAllContactPug,
    compileAllPrivacyPug,
    compileMcpPug,
    compileSectionFragments,
  ),
  gulp.parallel(compileStyles, compressImages, brandLogo, webpackScripts),
  cdn,
  gulp.parallel(criticalCss, copy, apiBuild),
);

export default gulp.series(serve, watch);
