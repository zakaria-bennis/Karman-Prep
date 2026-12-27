# The Library's observatory and book

Both are modelled and lit in code, in Blender (free, 5.3), and kept in `public/library/` as small pictures. No picture
here was made by an AI image generator, bought or downloaded.

```bash
blender -b --factory-startup -P scripts/art/library/observatory.py -- <folder> 100 110 moon,lamp
```

```bash
blender -b --factory-startup -P scripts/art/library/book.py -- <folder> 128
```

```bash
node scripts/art/library/webp.mjs <folder>
```

The first two numbers of the observatory are the size in percent and the samples per point: 45 and 48 give a quick look.
`heroes/observatory.ts` and `heroes/bookLight.ts` show the results. `book.py` and `bookLight.ts` share the line a page
makes (`arch`) and the sun's direction: change both together.
