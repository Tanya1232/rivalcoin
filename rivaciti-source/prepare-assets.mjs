import { mkdir, readdir, copyFile } from 'node:fs/promises';

const source = new URL('../sunset-district/assets/', import.meta.url);
const destination = new URL('./public/assets/', import.meta.url);
await mkdir(destination, { recursive: true });
for (const file of await readdir(source)) {
  if (/\.(?:glb|jpg|txt)$/.test(file)) {
    await copyFile(new URL(file, source), new URL(file, destination));
  }
}
