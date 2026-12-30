# 空间构型和内部运动的派生汇总

站点数据快照为 `b5b67a57d1c9eb676efdf27f27ba8ae22dd0669e`，含三个汇总、两个生成脚本及相应的静态模块。上一个线上站点为 `8e26fafb9f4c588bde4ea9051ebbe1cf8a944017`。离线计算通过汇总中的版本号和源码、输入清单摘要识别。两篇分别显示计算和汇总文件的 SHA-256 前缀。

## 总览与第一篇

- `/research/` 的 `overview.js` 只复用第二篇的 `motion-1`，按 `figure`、`old`、`joint` 读取三组重心及标准差。相同能窗、相同角度的差先取绝对值，再等权平均。`overview-check.mjs` 将计算值与保存的原始精度指标核对，另查两篇文章和全部锚点。
- `/research/geometry/` 的 `space-1` 与第二篇共用铌靶示例。两篇独立进行对照，避免把第一篇的固定宽度与第二篇不同切线约定的结果相减。

- `summary.json` 只包含求积和分箱后的汇总。参数、分析版本和源清单摘要随文件保留，分析指纹来自计算代码与输入表的字节内容。项目只部署 `public/`。
- `build.mjs` 将汇总写成静态 ES 模块并记录 JSON 文件的 SHA-256。更新时执行 `rtk bypass node scripts/research/build.mjs`，再用 `rtk bypass node scripts/research/build.mjs --check` 检查模块是否与汇总逐字节一致。
- `check.mjs` 随 `rtk npm test` 执行。检查 2,196 个单构型、间距概率、质心恒等式、曲线重心、能量分解和窗口对照。
- `research-math.js` 根据两个团簇的位置实时算坐标。空间统计与谱形来自已算好的快照，拖动某一构型不改变整体统计。

## 第二篇的 motion-1

研究记录中的 `joint_motion/summary.py` 导出 `motion.json`，由本仓库的 `motion-build.mjs` 生成 `motion-data.js`。计算源码与输入表的 SHA-256 清单摘要前缀为 `c57d022028ca78c6`，完整摘要在汇总的 `analysis` 字段。网页同时给出汇总文件自身的摘要。修改汇总后运行以下命令。

```sh
rtk bypass node scripts/research/motion-build.mjs
rtk bypass node scripts/research/motion-build.mjs --check
rtk npm test
```

采用 ⁷Li + ⁹³Nb，实验室系 24 MeV。内部位置按保留符号的 α–t 重叠振幅与空间选择计算。固定入口距离的宽度来自方位导数积分，绝对值分布来自圆周傅里叶分解。两者均来自同一筛选振幅。将内部切向动量作为出口偏移量是本轮检验的假设。对照 [Pandit 等图 4](https://arxiv.org/pdf/2110.01021#page=4)，比较 13–26 MeV 的归一化谱形，并列出落在窗外的模型比例。细分积分的矩与 1 MeV 分箱展示分开保存。

`motion-check.mjs` 由整站校验调用。项目中只保存汇总，完整的输入清单、复算方法和离线抽样记录由数值研究单独维护。更新汇总时同步检查两篇的导航、缓存版本和来源标记。

### 节点附近的积分

补充文件 `node-profile.json` 由 `joint_motion/node_analysis.py` 计算，版本 node-1。源码与父分析指纹的组合摘要前缀为 `dcd2681b968b363c`。先求 α–t 振幅的内部过零点，再比较相同间距范围内的概率积分与切向导数模平方积分。用 0.25、0.50、0.75 fm 三种半宽检查分段的影响。半宽只用于解释积分，不会重新筛选模拟事件。页面显示的节点数据由同一个 motion-build 脚本导入并标记摘要。

## 第一篇的数值从哪里来

计算工作区中的 space-1 由 `spatial.py`、`space_study.py`、`diagnosis.py`、`angular_selection.py`、`export_summary.py` 生成。研究记录同时保存 `sources.json` 和离线复算步骤。网页独立读取此处的汇总，无跨仓库文件依赖。

| 汇总键 | 生成时的输入 | 含义 |
|---|---|---|
| targets | positions.csv、s_bins.csv | 质量数、靶面参数和每种固定 R 的条件分布。s_mass 从 0 起每 0.5 fm 一格，末格包括 s ≥ 14 fm |
| spectra | Nb_comparison.csv、Nb_shapes.csv | 13–26 MeV 的平均值、标准差、每 1 MeV 的面积比例 |
| selection | Nb_angle_selection.csv | 实际通过角度与能窗条件的模型样本，R10、R90 为分位点 |
| terms | Nb_energy_terms.csv | 逐事件取平均的能量项，未做显示用分箱 |
| windows | Nb_windows.csv | 共同能窗端点变化，以及 ±1°、±2°、±3° 的独立序列复算 |

`figure` 是由 [Pandit 等的预印本](https://arxiv.org/pdf/2110.01021#page=4) 图 4(b–d) 红色数据点内插、积分所得，35°、45°、70° 分别取 42、40、34 个点。只保留重算后的汇总，不提供原始点。其余均为本项目模型。没有按该实验重拟合，也没有复现完整探测响应、符合门或论文中的 DWBA。

固定 R 的内部波函数取 [Argonne 旧表](https://www.phy.anl.gov/theory/research/overlap_old/li7.at) Aat33，6 fm 外接库仑 p 波。靶面参照 [De Vries 表 I](https://discovery.phys.virginia.edu/research/groups/ncd/dldata/1987_source.pdf)，团簇尺寸参照 [Ekström 表 I](https://arxiv.org/pdf/1502.04682#page=2)。α 取同表的 1.6755 fm，首页图解维持原来的 1.6785 fm。两种取值对本页六组距离的 α 条件修正相差不到 0.000013 fm。电荷尺寸只用于敏感性试算。

复算时在计算环境中完成物理检查，只将新的派生汇总放入本目录。原始材料、计算源码和来源清单一并留在研究工作区。更新汇总时同步更新快照版本和缓存标识。
