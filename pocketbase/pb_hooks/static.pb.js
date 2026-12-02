/// <reference path="../pb_data/types.d.ts" />
/**
 * The two front-ends built into pb_public, cached according to how their files are named:
 *
 *    /admin/assets/*  file names carry a content hash → cached for a year, never stale
 *    /admin/*         index.html, manifest, icons → revalidated on every load, so the shop's
 *                     tablet picks up a deploy at once (unchanged files cost only a 304)
 *    /pre-order/*     the website module; the bakery's HTML links it by a fixed name, so it
 *                     is revalidated too
 *
 * Handlers run in isolated contexts and cannot see top-level constants, hence the literals.
 */

// The server's own address leads to the staff admin.
routerAdd('GET', '/{$}', (e) => e.redirect(302, '/admin/'));

routerAdd('GET', '/admin/{path...}', (e) => {
   const path = e.request.pathValue('path');
   // Screens have their own URLs (/admin/pickup…), so an address without a file extension
   // serves index.html; a missing file stays a 404 instead of HTML.
   const isFile = /\.[a-z0-9]+$/i.test(path);
   const root = `${__hooks}/../pb_public/admin`;
   // Only an existing hashed file may be cached for good; a 404 must not stick for a year.
   let isHashedAsset = false;
   if (path.startsWith('assets/')) {
      try {
         $os.stat(`${root}/${path}`);
         isHashedAsset = true;
      } catch {
         // missing file: PocketBase answers 404 below
      }
   }
   e.response
      .header()
      .set('Cache-Control', isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache');
   return $apis.static($os.dirFS(root), !isFile)(e);
});

routerAdd('GET', '/pre-order/{path...}', (e) => {
   e.response.header().set('Cache-Control', 'no-cache');
   return $apis.static($os.dirFS(`${__hooks}/../pb_public/pre-order`), false)(e);
});
