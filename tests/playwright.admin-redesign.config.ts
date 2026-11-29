import {defineConfig} from '@playwright/test';
import {fileURLToPath} from 'node:url';
import base from '../playwright.admin.config.js';
export default defineConfig({...base,testDir:'./admin-e2e',outputDir:'../test-results/admin-redesign',webServer:{cwd:fileURLToPath(new URL('..',import.meta.url)),command:'node --import tsx scripts/test-admin-server.ts',url:'http://127.0.0.1:4320/api/health',env:{NODE_ENV:'test',DATABASE_PATH:':memory:'},reuseExistingServer:true,timeout:60000}});
