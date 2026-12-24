import assert from 'node:assert';
import { createRequire } from 'node:module';
const { validateRow } = createRequire(import.meta.url)('../assets/js/validator.js');
assert.deepStrictEqual(validateRow({className:'五甲',seat:1,score:90,confidence:.95}),[]);
assert.ok(validateRow({className:'五甲',score:90,confidence:.95}).includes('缺座號'));
assert.ok(validateRow({className:'五甲',seat:1,score:101,confidence:.95}).includes('超分'));
assert.ok(validateRow({className:'五甲',seat:1,score:90,confidence:.5}).includes('低信心'));
console.log('validator OK');
