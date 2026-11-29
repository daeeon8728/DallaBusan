import {defineConfig} from '@playwright/test';
import base from './playwright.community.config.js';
export default defineConfig({...base,outputDir:'../test-results/redesign',use:{...base.use,baseURL:'http://127.0.0.1:4343'},webServer:{...base.webServer,command:'node apps/server/dist/index.js --serve-web',url:'http://127.0.0.1:4343/api/health',env:{NODE_ENV:'test',HOST:'127.0.0.1',PORT:'4343',DATABASE_PATH:':memory:',COMMUNITY_ALLOWED_ORIGINS:'http://127.0.0.1:4343'},reuseExistingServer:true}});
