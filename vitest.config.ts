import { defineConfig } from 'vitest/config';

// 只收集 src/ 下的测试：docs/ 里放的是调研归档（含浏览器/纯函数实验脚本，
// 文件名可能带 .test.mjs），它们不是本包的测试套件，不该被 vitest 收集。
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'dist/**', 'docs/**'],
  },
});
