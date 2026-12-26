# docs/evidence — 打包与安装决策的证据存档

一次性的测量、A/B 实验与故障规避记录。每篇的结论与边界以文内「结论 / 目的」段为准；
仓库当前状态以根 README 与 CHANGELOG 为准。本目录只增不改：旧证据保留原样，
新证据新增文件并在下表追加一行。

| 文件 | 主题 | 结论摘要 |
| --- | --- | --- |
| [windows-installer-upgrade-2026-08-25.md](windows-installer-upgrade-2026-08-25.md) | Windows 安装器升级与覆盖安装修复 | 通过。仅修改 Electron/NSIS 安装与退出协调，未动子模块与 DSH 底层；`assets/windows-installer-reproduction.png` 与 `assets/windows-installer-upgrade-smoke.png` 为复现与冒烟截图。 |
| [windows-nsis-ab-methodology.md](windows-nsis-ab-methodology.md) | NSIS「直接解压」vs「暂存替换」A/B 方法 | 量化直接解压补丁的性能收益，并观察升级中断、目标文件占用时两种流程留下的安装状态；是方法记录，不是撤销补丁的决定。 |
| [windows-nsis-uninstaller-stub-2026-11-14.md](windows-nsis-uninstaller-stub-2026-11-14.md) | NSIS 卸载器 stub 运行失败与规避 | `dist:win` 在 2.2.12、2.2.10 等版本上运行时准备、载荷装配、载荷校验与 fuses 均通过，随后停在 NSIS 阶段；记录现象与规避方式。 |
| [vendor-retention-policy-2026-12-26.md](vendor-retention-policy-2026-12-26.md) | vendor/patches 保留策略与生命周期修复（批次 4 审计） | 保留集 = 当前双通道快照 0.4.0-alpha.1 + N=3 历史窗口（0.3.0-rc.3/4/5）+ 3 个 AA tgz；剪除 12 目录、238 补丁、死 pi-ai 补丁与 6 个 tgz；守卫落 .gitignore 注释段与 verify-layout.mjs。 |