# Blando studio preview

A static design preview for Blando Studiio. No build step and nothing to install: `index.html` is the start page.

## Host on Vercel

1. Put these files in the top level of a GitHub repository, so `index.html` isn't inside another folder.
2. In Vercel, add a new project and import the repository.
3. Framework preset: Other. Leave the build command and output directory empty. Deploy.

The page asks search engines not to list it. Remove the `robots` line in `index.html` to change that.

This is a preview, not a shop. The cart and checkout only work in Shopify, with the separate theme code.
