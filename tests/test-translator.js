/* 翻译引擎单元测试（Node，无需浏览器） */
const assert = require('node:assert');
const path = require('node:path');
const T = require(path.join(__dirname, '..', 'src', 'shared', 'translator.js'));
let passed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log('  PASS ' + name); }
  catch (e) { console.error('  FAIL ' + name + ' -> ' + e.message); process.exitCode = 1; }
}

check('词库规模 >= 360', () => assert.ok(T.dictionarySize >= 360, 'size=' + T.dictionarySize));
check('导航：Products → 产品', () => assert.strictEqual(T.translateText('Products'), '产品'));
check('仓库页：About → 关于', () => assert.strictEqual(T.translateText('About'), '关于'));
check('安全：Security and quality', () => assert.strictEqual(T.translateText('Security and quality'), '安全与质量'));
check('相对时间：Updated 3 days ago', () => assert.strictEqual(T.translateText('Updated 3 days ago'), '更新于 3 天前'));
check('相对时间：2 days ago', () => assert.strictEqual(T.translateText('2 days ago'), '2 天前'));
check('相对时间：yesterday', () => assert.strictEqual(T.translateText('yesterday'), '昨天'));
check('计数：1.2k stars', () => assert.strictEqual(T.translateText('1.2k stars'), '1.2k 星标'));
check('计数：14 commits', () => assert.strictEqual(T.translateText('14 commits'), '14 次提交'));
check('代码原样保留', () => assert.strictEqual(T.translateText('const x = 1'), 'const x = 1'));
check('中文不参与回译', () => assert.strictEqual(T.translateText('拉取请求'), '拉取请求'));
check('空字符串安全', () => assert.strictEqual(T.translateText(''), ''));
check('数字不误伤', () => assert.strictEqual(T.translateText('12345'), '12345'));
check('大小写不敏感短标签：PULL REQUESTS', () => assert.strictEqual(T.translateText('PULL REQUESTS'), '拉取请求'));
check('长句不盲目替换', () => {
  const s = 'This is a very long English sentence that should not be partially translated by short-label fallback.';
  assert.strictEqual(T.translateText(s), s);
});
console.log('\ntranslator: ' + passed + ' checks passed, dictionarySize=' + T.dictionarySize);
if (process.exitCode) process.exit(process.exitCode);