#!/usr/bin/env node
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { updateAssets } from './assets.js';
const [, , command, config = 'site.config.mjs'] = process.argv;
if (command !== 'assets:update')
    throw Error('Usage: ui-build assets:update [site.config.mjs]');
await updateAssets((await import(pathToFileURL(resolve(config)).href)).default);
console.log('Updated asset lock. Review the changes before committing.');
