// Urban-health terminology and task-specific presentation copy.
export default Object.fromEntries(`
遥知脉象|UrbanPulse
哪些街区同时存在公共空间和空气环境短板，并需要结合人口与服务优先复核？|Which neighborhoods have combined public-space and air-quality weaknesses, and need priority review alongside population and service needs?
哪些街段周边的可见绿色、天空开放与空间通透需要优先复核？|Which streets need priority review of visible greenery, sky openness and spatial visibility?
哪些区域的空气环境评价相对偏弱，主要由哪些指标拉低？|Which areas have lower air-quality scores, and which metrics drive them?
哪些人口观察单元的本地服务地点供给较低，可作为配置复核的候选区域？|Which population cells have limited local service provision and should be considered for allocation review?
对可用单项评分按场景权重重新归一化；得分低于关注线的网格进入复核清单。|Available metric scores are renormalized with focus-specific weights. Cells below the attention threshold enter the review list.
融合六项污染物环境表现评分；这是0–5分相对评价，不是实测浓度或AQI。|Combines six air-quality performance scores. This is a relative 0–5 assessment, not measured concentrations or AQI.
按2公里观察单元中心归属范围，比较每万人本地地点数；同单元人口和地点来自现有聚合成果。|Compare local services per 10,000 people using 2 km cells assigned by their centers. Population and service counts use existing cell aggregates.
本地地点供给低于当前每万人|Local provision is below the current threshold of
处关注线，需核对类别与实际服务能力|locations per 10,000 people. Verify service categories and actual capacity.
当前任务|Current Assessment
缺失指标不参与该街段权重分母。|Missing metrics are excluded from the segment's weight denominator.
正在加载|Loading
输出与用途|Outputs & Uses
中心位置、步行时长与道路网络|Center location, walking duration and road network
环境表现|environment performance
与空气评价低值，优先在三维中复核其人口、服务与绿地背景|and lower air-quality scores; review their population, services and green-area context in 3D first
单元同时存在公共空间|units show combined public-space
其中|including
个观察网格|observation cells
已保存任务|Saved Assessment
关注程度|Attention Level
三维展示模式|3D display mode
建筑实景|Building Scene
多尺度专题|Multiscale Themes
广州建筑三维工作台|Guangzhou 3D Building Workspace
底座与图层|Basemap & Layers
场景位置|Scene location
场景加载半径|Scene loading radius
地图选中位置|Selected Map Location
建筑白膜|Building Massing
水系与绿地|Water & Green Areas
道路网络|Road Network
主要道路着色|Road Coloring
深灰 · 空间参照|Dark Gray · Spatial Context
加载视野中心|Load View Center
点选道路或建筑，查看环境指标|Select a road or building to explore environment metrics
地图二维三维切换|Switch between 2D and 3D
查看地图选中点的三维模型|View the selected location in 3D
请先在二维地图点击一个位置|Select a location on the 2D map first
恢复初始视角|Reset Camera
俯视地图|Top View
关闭图层|Close Layers
正在构建街区场景|Building the Neighborhood Scene
关闭空间详情|Close Feature Details
BUILDING / 建筑详情|BUILDING / DETAILS
STREET / 道路指标|STREET / METRICS
名称未收录|Name Not Available
未命名道路|Unnamed Road
模型高度|Model Height
建筑占地|Building Footprint
走廊总长度|Corridor Length
路网边长度|Network Edge Length
正在读取环境指标…|Loading environment metrics…
重新读取|Reload Details
邻近街段环境参考|Nearby Street Environment Reference
街道空间|Street Environment
各指标为 0—5 分环境评价，高分表示表现较好。|Metrics use a 0–5 environment score. Higher scores indicate better performance.
发现|Findings
输出|Report
网格|Cells
元|CNY
含|Includes
增量|Increment
高程|Elevation
高度|Height
小时|hours
已就绪|Ready
米 ·|m ·
需复核|Review needed
可追溯|Traceable
请稍候|Please wait
套情景|scenarios
界面语言|Interface language
规则降级|Rule-based fallback
展开全部|Show All
收起配置|Collapse Settings
调整配置|Edit Settings
场景评分|Assessment Score
诊断发现|Findings
· 地点|· Places
· 原始|· Original
服务缺口|Service Gaps
三维定位|Locate in 3D
新建体检|New Assessment
开始体检|Start Assessment
低分街段|Low-scoring Segments
场景评价|Assessment Score
查看全部|View All
气象环境|Weather Context
请求失败|Request failed
；绿地面|; Green area
体检单元|Assessment Unit
演示用户|Demo User
每万人地点|Services per 10,000 People
可解释报告|Explainable Report
已保存任务|Saved Assessment
低供给单元|Low-provision Units
个优先单元|priority units
指标完整率|Metric Completeness
待方案比较|Ready for Comparison
行政区范围|District Area
；服务地点|; Service locations
；网格尺度|; Grid size
路线已显示|Route Displayed
事实如下：|Facts:
重新选择中心|Choose Another Center
在地图选中心|Choose Center on Map
尚未选择中心|No center selected
运行本次体检|Run Assessment
空间事实解读|Spatial Fact Summary
综合评分分级|Composite Score Classes
· 环境基线|· Environment baseline
人居环境体检|Living Environment Assessment
展开诊断摘要|Expand Assessment Summary
服务供给单元|Service Provision Cell
空间事实摘要|Spatial Fact Summary
设置改善参数|Set Improvement Parameters
街段指标地图|Street Metric Map
气象背景参考|Weather Context
区域分析摘要|Area Analysis Summary
正在框选区域|Selecting Area
请在地图选择|Select on the map
· 基线均值|· Baseline mean
来自区域诊断|From Area Diagnosis
已发起下载：|Download started:
区域分析结果|Area Analysis Results
方案响应单元|Scenario Response Cells
已取消当前框选|Area selection canceled
沿用已诊断范围|Use Assessed Area
条街段参与统计|street segments included
需优先核实样本|Samples Requiring Priority Review
AI 事实解读|AI Fact-based Insights
已定位体检单元|Assessment unit located
需核实评价依据|Review assessment evidence
可继续空间复核|Continue spatial review
AI解读已保存|AI insights saved
改善对照已保存|Comparison saved
GeoAI问图|GeoAI Explorer
自定义 ROI|Custom ROI
请在地图拖出矩形|Draw a rectangle on the map
使用矩形诊断范围|Use Rectangular Assessment Area
问题中的区名优先|District in question takes priority
框选人口分析范围|Select Population Analysis Area
进入此处建筑三维|Explore Buildings Here in 3D
显示生活服务地点|Show Local Services
优先核实评价依据|Review Assessment Evidence First
当前解读所选单元|Insights for the selected unit
AI解读本次任务|Explain This Assessment with AI
AI解读尚未生成|AI insights not generated
改善对照尚未生成|No comparison generated
正在读取任务记录|Loading Assessment Records
· 已有AI解读|· AI Insights Available
绿视率 +0.5|Green View +0.5
高德地点搜索失败|Place search failed
高德地址解析失败|Address lookup failed
/ 5；空气环境|/ 5; Air quality
/ 5；估计人口|/ 5; Estimated population
米；最少街段样本|m; Minimum segment samples
比较公共空间改善|Compare Public Space Improvements
查看环境友好路线|Explore Friendly Routes
服务供给值得核查|Review Service Provision
核对步行服务覆盖|Review Walking Coverage
继续区域改善比较|Continue Area Improvement Comparison
服务配置候选单元|Service Allocation Candidates
选择对角，完成范围|Select the Opposite Corner
在地图选择矩形起点|Select the First Corner
在地图框选诊断范围|Select Assessment Area on Map
正在执行空间诊断…|Running spatial assessment…
· 空天地多源感知|· Integrated Space–Air–Ground Sensing
空间形态与环境评分|Urban Form & Environment Scores
体检结果与AI解读|Assessment Results & AI Insights
正在生成体检结果…|Generating assessment results…
服务地点 / 万人|Services / 10,000 People
空间与空气双维叠加|Combined Space & Air Weaknesses
AI正在联合解读…|AI is analyzing the combined evidence…
先选择一个问题单元|Select a Priority Unit First
编辑 A/B 参数|Edit A/B Settings
从一个真实区域开始|Start with a Real Area
定位原始与估算评分|Locate Original & Estimated Scores
比较距离与环境表现|Compare Distance & Environment
公共空间品质需关注|Public Space Quality Needs Review
空气环境评价需复核|Air Quality Assessment Needs Review
点选位置查看建筑三维|Select a Location to View 3D Buildings
回到该单元的空间证据|Back to This Unit's Spatial Evidence
分别设定新增地点数。|Set the number of added locations for each plan.
正在计算并生成地图…|Calculating and preparing the map…
计算方案并在地图对照|Calculate & Compare on Map
区域模式数据暂不可用|Modeled area data temporarily unavailable
分析实际路网可达范围|Analyze Network Accessibility
基于空间工具解读问题|Explore Questions with Spatial Tools
高德地点服务加载失败|Place service failed to load
已撤回起点，请重新选取|First point removed. Select it again.
请点击地图选取分析中心|Select an analysis center on the map
广州三维形态与环境感知|Guangzhou 3D Form & Environment
先运行一次城市体检任务|Run an Urban Health Assessment First
正在汇总街段与环境指标|Aggregating Street & Environment Metrics
核对局部建筑与空间关系|Review Local Buildings & Spatial Relationships
六项污染评分 +0.3|Six Air Quality Scores +0.3
向GeoAI追问此区域|Ask GeoAI About This Area
评分前 20 个街道周边|Top 20 Street Areas by Score
；本页比较规则评分响应。|; this page compares rule-based score responses.
天空 / 可视 +0.4|Sky View / Visibility +0.4
尚未请求该单元的AI解读|AI insights have not been requested for this unit
该单元不属于当前体检任务|This unit is not part of the current assessment
地图仅在选点模式下接收参数|The map accepts locations only in selection mode
遥知脉象_样本复核.csv|UrbanPulse_sample_review.csv
公共空间品质与区域环境体检|Public Space Quality & Area Environment Assessment
选择行政区或框选自定义范围|Choose a district or select a custom area
未配置高德 Web Key|Amap Web Key is not configured
本次分析请求未完成，请重试|Analysis incomplete. Please retry.
有绿地，也要看街道是否见绿|Green space does not always mean greenery is visible from the street
当前气象服务返回的天气与温度|Weather and temperature returned by the weather service
概括所选区域的环境优势与短板|Summarize the selected area's environmental strengths and weaknesses
遥知脉象_实证对照记录.json|UrbanPulse_validation_record.json
遥知脉象_ROI.geojson|UrbanPulse_ROI.geojson
遥知脉象_区域体检报告.json|UrbanPulse_area_report.json
遥知脉象_改善情景报告.json|UrbanPulse_scenario_report.json
暂时无法连接分析服务，请稍后重试|Unable to connect to the analysis service. Please retry shortly.
遥知脉象_体检任务报告.json|UrbanPulse_assessment_report.json
遥知脉象_体检任务报告.html|UrbanPulse_assessment_report.html
结合六项环境表现评分核对薄弱指标|Review weaknesses across six air-quality performance scores
分析服务未返回完整结果，请稍后重试|The service returned incomplete results. Please retry shortly.
AI暂不可用，保留规则与空间事实摘要|AI unavailable. Rule-based and spatial fact summaries are retained.
分析范围过大，请缩小后再进入后续分析。|The area is too large. Reduce it before continuing.
绿视、天空开放、通透与围合的组合评价偏低|Combined green view, sky openness, visibility and enclosure scores are relatively low
原始评价占比较低，先做现场或独立资料复核|Original assessments have limited coverage. Review field or independent evidence first.
当前解读完整体检任务；可先在发现中选择单元|Insights for the full assessment. Select a unit in Findings for local insights.
行政区暂不可用，仍可绘制或导入范围开展诊断。|Districts are unavailable. Draw or import an assessment area instead.
选择两个对角 · Esc取消 · 退格撤回起点|Select two corners · Esc to cancel · Backspace to undo
圈选范围，识别空间品质与环境指标的相对薄弱项。|Select an area to identify relative weaknesses in space quality and environmental metrics.
0—5分相对环境评价；人口为100米栅格估计，地点来自已有分类|Relative environment scores from 0 to 5; population estimated from a 100 m raster; services use existing classifications
当前单元可继续查看空间与服务背景，尚无明确低值组合线索。|Explore the unit's spatial and service context. No clear combination of low scores is identified.
尚未附加人工对照与独立样本核验，不能报告效率节省或诊断准确率。|Manual comparisons and independent sample validation have not been attached. Efficiency savings or diagnostic accuracy cannot be reported.
输入各指标评分增量，两套方案使用同一范围与基线。|Enter metric increments. Both plans use the same area and baseline.
绿地面与街景绿视评价采用不同观察方式，需交叉核对|Green area and street-level green view use different observation methods and should be cross-checked
按当前服务压力顺序假设增配地点，不代表可建设地块或设施真实容量。|Additional services are assumed in order of current service pressure. These are not buildable parcels or actual facility capacities.
只调整单项环境评分，按同一场景权重重算；不推断工程投入和真实收益。|Adjust individual environment scores and recalculate using the same focus-specific weights. Construction costs and realized benefits are not inferred.
建筑采用广州已收录轮廓；绿地面积与街景绿视分别解释，人口与地点用于周边背景。|Buildings use recorded Guangzhou footprints. Green area and street-level green view are interpreted separately; population and services provide local context.
公共空间与空气环境各占50%的规则评价；分维度解释，结合人口与服务背景复核，不作为医学风险或官方达标判定。|Public space and air quality each receive 50% weight. Interpret each dimension separately and review population and service context. This is not a medical risk or official compliance assessment.
AI赋能空天地多源感知的城市智能体检系统|AI-powered urban health assessment with integrated space–air–ground sensing
城市智能体检|Urban Health Intelligence
城市智能体检系统|Urban Health Intelligence System
城市有脉，|A city's pulse.
健康可见。|Well-being, revealed.
协同感知城市，|Sense the city together.
读见城市|Understand its
脉象。|living pulse.
从多源感知，到城市洞察|From integrated sensing to urban insight
城市体检总览|Urban Health Overview
人居环境体检总览|Living Environment Overview
体检总览|Overview
体检与诊断|Assessment & Diagnosis
空间环境画像|Spatial Environment
改善与复核|Scenarios & Review
联合诊断工作台|Diagnostic Workspace
人居环境体检工作台|Living Environment Assessment
人居环境三维|3D Living Environment
三维环境|3D Environment
街道环境指标|Street Environment Metrics
街道人居环境画像|Street Environment Profiles
区域画像与框选|Area Profiles & Selection
区域环境诊断|Area Diagnosis
气象环境背景|Weather Context
气象与热环境参考|Weather & Thermal Context
环境友好出行|Environment-Friendly Travel
步行服务覆盖|Walkable Service Coverage
人口与服务配置|Population & Service Provision
人口与服务供给诊断|Population & Service Diagnosis
服务地点核查|Service Location Review
独立复核与成果|Independent Review & Reports
复核成果|Review & Reports
实证评估与成果|Validation & Reports
评价依据|Assessment Methods
评价依据与可解释性|Methods & Explainability
改善情景与方案对比|Improvement Scenarios & Comparison
GeoAI空间问图|GeoAI Spatial Explorer
GeoAI 体检解读|GeoAI Assessment Insights
GeoAI 诊断解读|GeoAI Diagnostic Insights
GeoAI · 城市问图|GeoAI · City Explorer
GeoAI 解读|GeoAI Insights
AI 体检工作台|AI Health Workspace
城市体检 · 全部功能|Urban Health · All Features
打开全部功能|Open all features
主导航|Main navigation
移动端主导航|Mobile navigation
用户菜单|User menu
功能菜单| menu
首页| home
访|G
访客用户|Guest
体检区域|Assessment area
选择体检重点|Choose a focus
联合体检|Joint Assessment
联合诊断|Joint Diagnosis
公共空间|Public Space
生活服务|Local Services
空间品质|Space Quality
空气环境|Air Quality
人居环境联合体检|Joint Living Environment Assessment
人居环境联合诊断|Joint Living Environment Diagnosis
公共空间品质|Public Space Quality
公共空间品质指标|Public Space Metrics
空气环境表现|Air Quality Performance
生活服务供给|Local Service Provision
人居环境体检入口|Living environment assessment
环境基线|Environment baseline
评分街段|Scored segments
刷新概况|Refresh overview
主题示意|Schematic view
暂停城市动效|Pause city animation
播放城市动效|Play city animation
体检结果三维|3D Assessment Results
三维预览|3D Preview
地图框选|Select on Map
开始|Start
最近体检|Recent Assessments
创建第一项|Create your first assessment
还没有体检记录|No assessments yet
返回总览|Back to Overview
专项分析工具|Specialist tools
街道画像|Street Profiles
友好出行|Friendly Travel
步行服务圈|Walking Catchment
人口与服务|Population & Services
实证成果|Validation
把线索，连成洞察。|Connect clues. Reveal insights.
定位公共空间与空气叠加短板|Locate overlapping public-space and air-quality weaknesses
识别见绿少、开敞偏弱的街道|Find streets with limited greenery and openness
定位空气环境需优先核查片区|Locate areas requiring air-quality review
核对人口需求与生活服务配置|Review population needs and local service provision
街景品质 × 空气评价 × 人口与服务背景|Streetscape quality × Air assessment × Population & services
绿视率 · 天空可视 · 可视距离 · 围合度|Green view · Sky view · Visibility · Enclosure
六项空气环境表现评分|Six air-quality performance scores
估计人口 · 本地地点 · 路网可达|Estimated population · Local services · Network accessibility
识别组合短板，明确复核与改善顺序|Identify combined weaknesses and prioritize review and improvement
定位薄弱街段，查看三维空间关系|Locate weak street segments and explore their 3D context
分清主导短板，补充气象与出行参考|Identify leading weaknesses with weather and travel context
先筛供给单元，再核对步行服务覆盖|Screen service provision, then review walkable coverage
选择体检重点，点击开始后计算结果|Choose a focus, then press Start to calculate
所选区域位置尚未就绪，请稍后重试。|The selected area's location is not ready. Please retry shortly.
任务配置未就绪|Assessment settings unavailable
任务记录未就绪|Assessment records unavailable
城市概况未就绪|City overview unavailable
体检完成，|Assessment complete,
个单元需关注|units need attention
范围与重点|Scope & Focus
复核与成果|Review & Reports
范围与指标|Scope & Metrics
实证与报告|Validation & Report
诊断任务|Assessment Task
任务配置|Task Settings
诊断场景|Assessment Focus
任务名称|Task Name
任务阶段|Task Stage
问题定位|Findings
方案比较|Compare Plans
任务结果|Results
体检重点|Assessment Focus
体检范围|Assessment Area
任务名称与计算口径|Task name & calculation settings
当前提示|Current Guidance
最新异常|Latest Issue
这次，关注什么？|What needs attention?
本次发现了什么？|What did we find?
联合解读与下一步|Combined Insights & Next Steps
让证据，指向行动。|Turn evidence into action.
下一步可以做什么？|What can you do next?
正在准备体检地图|Preparing the assessment map
正在打开体检任务|Opening the assessment
正在生成体检结果|Generating assessment results
体检步骤|Assessment steps
返回城市体检总览|Back to Urban Health Overview
复制任务链接|Copy Task Link
复制当前任务链接|Copy current task link
当前任务链接已复制|Task link copied
复制未成功，可直接复制地址栏链接|Copy failed. You can copy the address-bar link instead.
范围与指标参数已保存|Area and metric settings saved
体检范围与重点|Assessment scope & focus
可留空自动生成|Leave blank to generate automatically
任务名称，可留空自动生成|Task name (optional)
应用并开始体检|Apply & Start
选择已保存任务|Select a saved task
选择体检记录|Select an assessment
任务未能打开，请重试|Unable to open this assessment. Please retry.
任务暂未完成|Assessment not yet complete
任务暂不可用|Task unavailable
基线暂不可用|Baseline unavailable
场景暂不可用|Scene unavailable
范围内暂无可评价样本，请调整区域|No eligible samples in this area. Adjust the selection.
体检未完成，请查看错误提示后重试|Assessment incomplete. Review the error and retry.
任务暂未完成|Task not yet complete
当前任务没有可复核样本。|This assessment has no review samples.
选择研究范围|Choose a study area
固定诊断边界|Fix the assessment boundary
跟随当前地图|Use current map extent
圈选自定义范围|Draw a custom area
在地图框选自定义范围|Select a custom area on the map
广州市全域|All of Guangzhou
广州全市|Guangzhou City
广州全市 · 问题指定|Guangzhou · Specified in question
广州塔—六运小区|Canton Tower–Liuyun Community
广州塔 → 六运小区 · 局部真实底图|Canton Tower → Liuyun Community · Local basemap
越秀区|Yuexiu
海珠区|Haizhu
荔湾区|Liwan
天河区|Tianhe
白云区|Baiyun
黄埔区|Huangpu
番禺区|Panyu
花都区|Huadu
南沙区|Nansha
从化区|Conghua
增城区|Zengcheng
越秀公园|Yuexiu Park
天河体育中心|Tianhe Sports Center
所选区域中心|Selected area center
矩形诊断范围|Rectangular assessment area
清除矩形范围|Clear selection
撤回框选起点|Undo first corner
撤回起点|Undo first point
完成框选后开始分析|Select an area, then analyze
请先完成地图框选|Select an area on the map first
请先完成矩形框选|Draw a rectangle first
请先选择行政区或完成矩形框选|Select a district or draw a rectangle first
请先选择有效的体检范围|Choose a valid assessment area first
请选择有效的观察尺度|Choose a valid observation scale
每格街段数应为 1–100 的整数|Segments per cell must be an integer from 1 to 100
关注线应在 0–|The attention threshold must be between 0 and
之间|inclusive
每格最少街段|Minimum segments per cell
观察单元尺度|Observation cell size
米网格|m grid
关注线 / 网格|Threshold / Grid
关注线 /|Threshold /
500米|500 m
2公里|2 km
· 关注线|· Threshold
场景值|Assessment Score
指标均分|Mean Metric Score
待关注网格|Cells to Review
待关注单元|Units to Review
关注网格|Cells to Review
样本数量|Sample Count
空间单元|Spatial Unit
优先复核单元|Priority Review Units
上一个关注单元|Previous priority unit
下一个关注单元|Next priority unit
上一个单元|Previous unit
下一个单元|Next unit
优先查看的单元|Priority units
低于关注线|Below attention threshold
其他展示单元|Other displayed units
其他单元|Other units
非关注|No flag
需关注|Flagged
需优先核实|Priority verification required
满足样本规则|Meets sample criteria
当前规则下没有满足条件的低值网格|No low-scoring cells meet the current criteria
当前关注线下未检出低值单元|No units below the current threshold
个网格样本不足，未纳入优先级比较。|cells have insufficient samples and are excluded from prioritization.
最多展示180格；数值统计采用全范围|Up to 180 cells shown; statistics cover the full area
返回全范围|Show Full Area
返回完整范围|Show Full Area
返回完整任务|Show Full Assessment
清除所选单元，查看完整任务|Clear selected unit and show the full assessment
查看此单元的联合解读|View combined insights for this unit
所选单元 · 联合画像|Selected Unit · Combined Profile
街道参照 ·|Street reference ·
空间偏弱|Lower space quality
空气偏弱|Lower air quality
双维叠加|Combined weaknesses
估计人口|Estimated Population
栅格估计人口|Raster-based population estimate
本地服务|Local Services
本地地点|Local Services
建筑参照|Building Context
已收录建筑|Recorded Buildings
底图绿地面|Basemap Green Area
绿地面|Green Area
街道周边|Street Context
区域背景信息|Area Context
点选后关联背景证据|Select a unit to load contextual evidence
正在关联该单元的空间与人居背景…|Loading spatial and living-environment context…
指标差距与场景背景|Metric Gaps & Context
对满分差距的加权贡献|Weighted Gap to Maximum Score
条带显示指标距满分差距，按本场景权重计算整体评价。|Bars show each metric's gap to its maximum. The overall assessment uses this focus's weights.
AI联合解读|AI Combined Insights
AI解读|AI Insights
AI解读已保存到当前任务|AI insights saved to this assessment
AI解读未完成，可在当前任务重试|AI insights incomplete. Retry within this assessment.
AI解读这个单元|Explain This Unit with AI
AI 复核本次任务|AI Review of This Assessment
解读边界|Interpretation Limits
同范围街道品质、空气评价与周边人口服务背景|Street quality, air assessment, population and services within the same area
当前未形成明显组合短板，可继续核查实际街道与服务条件。|No clear combined weakness is identified. Continue reviewing actual street and service conditions.
进入独立复核与价值记录|Open Independent Review & Impact Records
附加实证对照|Attach Validation Records
从诊断到输出|From Diagnosis to Report
后端本次计算|Backend Computation
本次后端计算|Backend Computation
实证与成果|Validation & Reports
导出可打印体检报告|Export Printable Assessment Report
完整任务与空间证据 JSON|Full Task & Spatial Evidence JSON
完整 JSON|Full JSON
完整任务 JSON|Full Task JSON
可打印报告|Printable Report
独立参考与实际工时待录入|Independent references and actual time records not yet entered
问题单元与证据可定位|Findings and evidence can be located on the map
把发现、假设和复核一起交付|Deliver findings, assumptions and review together
返回上级体检：|Parent assessment:
已建立所选单元的改善对照任务|An improvement comparison task has been created for this unit
改善对照|Improvement Comparison
同域方案对照|Same-Area Plan Comparison
同一范围、两套假设|One Area. Two Alternatives.
A/B 改善对照|A/B Improvement Comparison
方案A|Plan A
方案B|Plan B
方案A · 增配假设|Plan A · Additional Services
方案B · 增配假设|Plan B · Additional Services
方案A · 单项改善|Plan A · Single-Metric Improvement
方案B · 组合改善|Plan B · Combined Improvement
方案A · 新增地点|Plan A · Added Services
方案B · 新增地点|Plan B · Added Services
方案A 新增地点|Plan A: Added Services
方案B 新增地点|Plan B: Added Services
指标增量|Metric Increment
计算并保存方案对照|Calculate & Save Comparison
切换基线与方案|Switch Baseline / Plans
地图方案对照|Map Comparison
完整范围 · 方案|Full area · Plan
统一比例|Shared Scale
地图着色：评分增量|Map color: score change
三维增量柱：柱高表达评分变化|3D columns: height represents score change
方案后|After Plan
· 低值|· Low
· 改善|· Improvement
方案对照已保存，可切换地图上的基线、A、B|Comparison saved. Switch between Baseline, A and B on the map.
方案计算未完成，已保留输入参数|Calculation incomplete. Your inputs have been retained.
各项指标增量应在 0–2 之间|Each metric increment must be between 0 and 2
新增地点数应为 0–20 的整数|Added locations must be an integer from 0 to 20
颜色和增量柱使用 A/B 共用比例；统计是评分假设响应。|Colors and columns use a shared A/B scale. Statistics reflect assumed score changes.
同范围、同场景权重生成A/B假设，在二维网格与三维关注标记中切换。|Generate A/B alternatives using the same area and weights, then compare 2D cells and 3D markers.
任务页的AI复核会绑定已保存的诊断事实，解释可随报告输出|AI review uses saved assessment facts. Its explanation can be included in the report.
三维关注标记 · 体检基线|3D Attention Markers · Assessment Baseline
三维立柱高低表达关注程度，不是实际建筑高度。地图为部分单元预览，统计使用完整范围。|Column height represents attention level, not building height. The map previews selected units; statistics cover the full area.
任务场景值与原综合评分分别解释|Task scores and original composite scores are interpreted separately
场景值按各自权重重算。底图绿地面积与街景绿视率分别解释，原始评价与邻近估算分别标识。|Task scores use their own weights. Basemap green area and street-level green view are interpreted separately. Original assessments and nearby estimates are labeled separately.
公共空间与空气环境各占50%的规则评价；人口、服务、绿地和建筑作为同域交叉证据，不直接相加为健康风险。|The rule-based assessment weights public space and air quality equally. Population, services, green areas and buildings provide contextual evidence; they are not added into a health-risk score.
相对环境评价；原始成果与邻近估算共同参与统计，不是医学风险、建筑安全鉴定或工程改造成效预测。|A relative environmental assessment using original results and nearby estimates. It is not a medical risk assessment, building safety inspection or prediction of construction outcomes.
人居环境体检的三维空间底座|3D spatial context for living-environment assessment
三维查看|View in 3D
三维|3D
视觉高度|Visual Height
源高程|Source Elevation
详细街段|Detailed Street Segments
连续主干道路廊道|Continuous Major-Road Corridors
综合评分|Composite Score
评分 <|Score <
评分 ≥|Score ≥
≤ 评分 <|≤ score <
· 场景值|· Assessment score
· 低分|· Low score
低分|Low score
空间定位|Locate
空间结果|Spatial Results
区域诊断|Area Diagnosis
附近地点|Nearby Places
健康地点|Health-supporting Places
场景|Scene
情景|Scenario
变化|Change
减少|Reduction
单元|Units
关注|Attention
重试|Retry
实证|Validation
报告|Report
地点|Locations
打开|Open
尚未选取|Not selected
操作反馈|Action feedback
关闭提示|Dismiss notification
共|Total
另有|Also
。匹配|. Matched
，匹配|, matched
条可用|available routes
已分析|Analyzed
已保留|Retained
请输入|Enter
4 类|4 types
项，地图展示|items; map displays
项；点击清单可定位。|items. Select a list entry to locate it.
条、下降|segments; decreased
条街段，其中改善|street segments; improved
条街段 ·|street segments ·
% · 可用|% · Available
% · 人口密度|% · Population density
· 问题指定|· Specified in question
· 已保存范围|· Saved area
· 来自区域诊断|· From area diagnosis
· 来自区域分析|· From area analysis
· AI解读|· AI insights
· 改善对照|· Improvement comparison
· 改善街段|· Improved segments
· 0–5 分|· 0–5 points
缺口 ·|Gap ·
人口集中 ·|Concentrated population ·
沿线短板：|Along-route weaknesses:
未核验|Not reviewed
任务生成|Created
实证评估|Validation
选择任务|Select Task
用时对照|Time Comparison
样本复核|Sample Review
保存导出|Save & Export
实证任务|Assessment Task
创建任务|Create Task
系统规则判定|System Classification
独立参考判定|Independent Reference
独立参考说明|Independent Reference Notes
复核内容导航|Review navigation
引擎计算耗时|Engine Computation Time
匹配对照次数|Matched Comparisons
时间减少比例|Time Reduction
独立参考依据|Independent Reference Source
参考：需关注|Reference: Flagged
参考：非关注|Reference: Not Flagged
上一组样本|Previous sample group
下一组样本|Next sample group
样本复核翻页|Sample review pagination
已核验样本|Reviewed Samples
样本一致率|Sample Agreement
保存实证记录|Save Validation Record
选择一项真实诊断任务|Select an Actual Assessment
对照口径与记录依据|Comparison Criteria & Record Sources
先固定任务与对照口径，再计算效率、工时差和样本一致性。|Fix the task and comparison criteria before calculating time savings and sample agreement.
让每一项成效，都有对应记录。|Support every impact claim with a record.
01 / 效率与人工成本对照|01 / Time & Labor Cost Comparison
02 / 独立样本复核|02 / Independent Sample Review
相同区域、相同任务、完整流程|Same Area. Same Task. Complete Workflow.
把规则判定与独立参考逐项对照|Compare rule-based classifications against independent references
人工平均用时 / 分钟|Mean Manual Time / min
系统平均用时 / 分钟|Mean System Time / min
人工单价假设 / 元每小时|Assumed Labor Rate / CNY per hour
次任务的工时差|matched tasks' time difference
按人工单价假设折算|Converted using the assumed labor rate
个样本 · 已核验|samples · Reviewed
核验表 CSV|Sample Review CSV
导出对照 JSON|Export Comparison JSON
可打印成果报告|Printable Report
实证记录已保存到当前浏览器|Validation record saved in this browser
记录未能保存，可先导出备份|Unable to save. Export a backup first.
复核流程与依据|Review Process & Criteria
5 项核对要点|5 Review Checkpoints
场景 / 区域|Focus / Area
任务 / 区域|Task / Area
问题是否明确|Is the problem defined?
查看体检任务|View Assessment
证据是否同域|Does the evidence cover the same area?
核对空间证据|Review Spatial Evidence
方案是否可对照|Are the plans comparable?
继续方案比较|Continue Plan Comparison
结果是否有独立依据|Is there independent validation?
填写下方实证|Enter Validation Below
是否进入具体应用|Has the assessment informed an application?
继续应用核查|Continue Application Review
把实证记录附入任务成果|Attach validation records to assessment outputs
相同任务的人工与系统工时、独立参考判定均由真实记录计算，未填写时保持空白。|Manual and system times and independent classifications are calculated from actual records. Unfilled values remain blank.
记录相同工作内容下的人工与系统用时；逐格填写独立参考，计算工时差和样本一致性。未录入的结果保持空白。|Record manual and system time for the same work, then enter independent references for each cell to calculate time differences and sample agreement. Missing results remain blank.
用时应包含定位、分析、复核和报告输出；接口耗时不能直接用作系统完整工时。|Timing should include locating, analysis, review and reporting. API latency is not full workflow time.
例如：相同范围、同样的指标与输出要求；记录日期、操作人员与计时方法。|For example: use the same area, metrics and output requirements. Record the date, operator and timing method.
填写现场核验、独立标注或参考成果的判定依据；不能仅以系统自己的评分作为真值。|Document field checks, independent labels or reference results. The system's own scores are not ground truth.
未写独立参考依据时不计算一致性；零分母显示“—”。当前样本是评分两端分层抽取，不能把样本一致率宣称为全市总体诊断精度。|Agreement is calculated only with an independent reference. Zero denominators display “—”. Samples are stratified from both score extremes; their agreement is not citywide diagnostic accuracy.
未提供正数用时、整数对照次数和口径说明时，不计算效益。负值如实表示系统流程耗时更多。费用是人工单价假设下的折算，不是已实现利润。|Benefits require positive time records, an integer comparison count and documented criteria. Negative values indicate a longer system workflow. Costs are estimates based on the assumed labor rate, not realized profit.
实证记录已保存在当前浏览器，可导出随报告提交。|Validation records are stored in this browser and can be exported with the report.
任务保存后，可在这里建立同口径对照与样本核验。|After saving an assessment, create comparable timing records and review samples here.
记录保存在当前浏览器；可导出为独立记录或合并进完整任务报告。|Records are stored in this browser. Export them separately or include them in the complete assessment report.
记录与任务范围、参数和结果绑定；不预填效果数字。|Records are linked to the task's area, settings and results. Impact figures are not prefilled.
用时由用户按相同任务口径录入；一致性依赖独立参考及当前分层样本，不等于总体诊断精度。|Users enter time using matched task criteria. Agreement depends on independent references and the stratified sample; it is not overall diagnostic accuracy.
实证与价值论证|Validation & Impact
EVIDENCE / 实证与价值论证|EVIDENCE / VALIDATION & IMPACT
价值论证 / 让成效有据可查|IMPACT / TRACEABLE EVIDENCE
人工对照、独立核验，与任务一起交付。|Deliver timing comparisons and independent validation with the assessment.
秒，不代表完整人工任务耗时。|s; not the duration of a complete manual assessment.
秒；它不是人工完整任务工时或诊断准确率。|s; neither full manual workflow time nor diagnostic accuracy.
计算口径与适用范围|Calculation Criteria & Scope
高级参数与评价口径|Advanced Settings & Criteria
实际分值范围|Actual Score Range
指标维度|Metric Dimensions
评分范围|Score Range
解释字段|Explanation Fields
证据等级|Evidence Level
响应跨度|Response Range
如何理解|How to Interpret
可用数据占比|Available Data
可信解释原则|Interpretation Principles
显示指标贡献|Show Metric Contributions
证据等级边界|Evidence Levels & Limits
权重敏感性|Weight Sensitivity
敏感性解释|Sensitivity Interpretation
权重（%）|Weight (%)
现有综合均值|Original Composite Mean
原综合环境评分|Original Composite Score
±50%权重响应跨度|Response Range at ±50% Weight
权重 +50%：|Weight +50%:
说明综合分由哪些单项指标构成。|Understand how individual metrics form the composite score.
先给出空间事实|Start with Spatial Facts
标记估算与缺失|Label Estimates & Missing Data
开展敏感性分析|Explore Weight Sensitivity
用于相对比较，不是医学等级|For relative comparison, not medical classification
单项分、权重、贡献、完整度|Individual scores, weights, contributions and completeness
原始评价与邻近估算分开标识|Label original assessments and nearby estimates separately
用可计算的指标回答具体问题|Answer specific questions with computable metrics
所有数值均由受控数据库查询返回。|All numerical values come from controlled database queries.
补充道路不伪装成原始环境观测。|Supplementary roads are not presented as original observations.
体检评价依据暂不可用|Assessment methods are temporarily unavailable
证据统计读取失败|Unable to load evidence statistics
已比较单项权重上下扰动对全库平均评分的响应。|Each metric's weight was varied to compare the response of the database-wide mean score.
原综合评分沿用下方十项权重；诊断任务按治理问题使用固定场景权重，仅对可用单项重新归一化。关注线由任务配置，不是官方达标线。|The original composite score uses the ten weights below. Diagnostic tasks use focus-specific weights, renormalized over available metrics. The attention threshold is task-defined, not an official standard.
原综合权重、数据来源分级、单项完整度与敏感性|Original weights, source levels, metric completeness and sensitivity
场景任务另用场景权重，不能与原综合评分混用|Task scores use focus-specific weights and must not be confused with the original composite score
在诊断任务中按网格汇总，形成可复核的问题单元|Aggregate results into cells to create reviewable units
任务按街段中心归属网格；少于设定样本数的格子不进入优先级比较。指标“距满分加权差距”为单项短板参考，缺项重归一化时不能简单相加当作总体得分损失。建筑样本、绿地面、人口和地点另外进行同域空间汇总。|Street segments are assigned to cells by their centers. Cells below the minimum sample count are excluded from prioritization. The weighted gap to maximum is a metric-level reference; with missing-data renormalization, these gaps cannot simply be added into an overall loss. Buildings, green areas, population and services are summarized separately within the same area.
绿视率35% · 天空可视25% · 可视距离25% · 围合度15%|Green view 35% · Sky view 25% · Visibility 25% · Enclosure 15%
CO · NO₂ · O₃ · PM2.5 · PM10 · SO₂ 评分|CO · NO₂ · O₃ · PM2.5 · PM10 · SO₂ scores
从多源感知，到城市洞察|From Integrated Sensing to Urban Insights
空天地协同 · 城市体检|Space–Air–Ground Sensing · Urban Health
开启城市体检|Explore Urban Health
城市体检工作台|Urban Health Workspace
进入体检工作台|Enter Workspace
从一条街道，理解一座城市。|Understand a city, one street at a time.
请输入账号或访客名称|Enter an account or guest name
管理与配置|Administration
多源数据支撑|Integrated Spatial Data
评分依据可追溯|Traceable Scoring Methods
城市多源感知|Integrated urban sensing
广州行政边界与路网示意|Schematic Guangzhou boundaries and roads
广州行政边界与道路网络|Guangzhou boundaries and road network
GUANGZHOU / 广州|GUANGZHOU
城市肌理 × 环境感知|Urban Fabric × Environmental Sensing
地图与脉线为系统主题示意|Map and pulse line are thematic illustrations
空天地感知|Integrated Sensing
多源空间数据协同|Coordinated Spatial Data
任务诊断|Task-based Diagnosis
问题网格与指标贡献|Priority Cells & Metric Contributions
可解释成果|Explainable Results
方案对照与实证记录|Plan Comparisons & Validation Records
感知 · 诊断 · 推演|SENSE · DIAGNOSE · EXPLORE
。面向公共空间、区域环境与服务供给，建立可追溯的诊断任务，连接问题定位、方案对照和实证报告。|. Create traceable assessments of public space, area environments and service provision, connecting findings, plan comparisons and validation reports.
人居环境体检的三维空间底座|3D Context for Living Environment Assessment
广州建筑轮廓、高度、道路与地面要素|Guangzhou building footprints, heights, roads and ground features
工作台暂未就绪，请稍后重新打开|The workspace is not ready. Please reopen it shortly.
三维场景暂未打开，请切回二维后重试|Unable to open 3D. Switch to 2D and retry.
地图尚未就绪，请稍后重试|The map is not ready. Please retry shortly.
地图尚未就绪，请稍后选择分析范围|The map is not ready. Select an area shortly.
正在准备三维场景…|Preparing the 3D scene…
地图服务查询失败：|Map query failed:
区域体检摘要|Area Assessment Summary
区域体检分析|Area Assessment
相对优势指标|Relative Strengths
需要关注指标|Metrics to Review
建立诊断任务|Create Assessment Task
区域背景信息|Area Context
前往环境出行|Open Friendly Travel
前往方案模拟|Open Scenarios
导出区域体检报告|Export Area Report
诊断范围 ·|Assessment area ·
请先选择起点和终点|Select an origin and destination first
起点与终点重合，请重新选择|Origin and destination overlap. Choose different points.
所选端点未能生成可用路线，请将端点移到相邻道路附近|No route was found. Move the endpoints closer to nearby roads.
路线未能生成，请调整端点后重试|Unable to calculate a route. Adjust the endpoints and retry.
路线暂时不可用|Route temporarily unavailable
四类路线已生成|Four route alternatives generated
类可用路线，其余可单独重试|route alternatives available; retry others individually
路线已更新，可切换二维与三维查看|Routes updated. Switch between 2D and 3D to explore.
个性偏好路线|Personalized Route
环境友好出行参考|Environment-Friendly Travel
出发点、目的地与环境评价指标|Origin, destination and environment metrics
取消选点|Cancel Selection
快速设定|Quick Settings
选择搜索中心|Choose a Search Center
地点筛选与结果|Place Filters & Results
请先搜索地点或在地图选点|Search for a place or select a point on the map
请先搜索或点击地图选择查询位置|Search for a place or select a query location on the map
没有找到匹配地点，请换一个名称|No matching places found. Try another name.
查找所选中心周边|Find places within
米的生活服务地点候选|m of the selected center
搜索中心、地点类别和范围|Search center, categories and radius
计算所选中心的|Calculate a
分钟步行生活圈|min walkable catchment
请先搜索或点击地图选择生活圈中心|Search for a place or select the catchment center on the map
步行生活圈与服务可达|Walkable Catchments & Service Access
基本设施覆盖|Basic Facility Coverage
人口分布与生活服务供给|Population & Local Service Provision
人口栅格尺度：|Population raster resolution:
栅格人口 · 本地地点 · 2公里观察单元|Population raster · Local services · 2 km observation cells
服务缺口分析失败|Service gap analysis failed
地点数 ÷ 估计人口 × 10000；按2公里观察单元中心归属范围，比较每万人供给。|Service count ÷ estimated population × 10,000. Coverage uses the centers of 2 km observation cells to compare service provision per 10,000 people.
按人口规模与健康地点供给识别优先核查片区。地图展示服务压力较高的观察单元，结果用于候选区域筛查。|Screen priority areas using population and health-supporting service provision. The map shows observation cells with higher service pressure for further review.
气象与热环境参考|Weather & Thermal Context
气象温度不替代遥感地表温度，也不直接认定热岛强度|Weather temperature does not replace remotely sensed land-surface temperature or directly measure urban heat-island intensity
查看区域天气、体感与空气质量模式背景，用于辅助环境解读，不等同遥感地表温度或街段热岛诊断。|View weather, feels-like temperature and modeled air-quality context. These support interpretation and are not remotely sensed land-surface temperature or street-level heat-island diagnosis.
休憩地点候选|Resting Place Candidates
UV 日最高|Daily Peak UV
综合 AQI|Overall AQI
广州市中心示例点|Example Point in Central Guangzhou
体检单元中心|Assessment Unit Center
返回体检解读|Back to Assessment Insights
方案设置与分析|Scenario Settings & Analysis
公共空间改善情景|Public Space Improvement Scenario
沿用区域诊断范围|Use Assessment Area
导出改善情景报告|Export Scenario Report
有效指标覆盖|Available Metric Coverage
污染表现改善|Air Performance Improvement
评分提升|Score Increase
改善街段|Improved Segments
方案影响街段已高亮|Affected street segments highlighted
诊断范围已过期，请从区域诊断重新进入。|The assessment area has expired. Reopen it from Area Diagnosis.
方案评估请在改善情景与方案对比完成。|Evaluate alternatives in Scenarios & Plan Comparison.
路线规划与对比请在环境友好出行页面完成。|Plan and compare routes in Environment-Friendly Travel.
普通问图可直接提交；生活圈和地点检索需先在地图选择中心。|Submit ordinary spatial questions directly. Catchment and place queries require a center on the map.
这项分析需要中心点，请点击“在地图选中心”|This analysis needs a center. Select “Choose Center on Map”.
区列表暂不可用，可在问题中直接写区名。|District list unavailable. Include the district name in your question.
选好任务，提出一个空间问题。|Select a task. Ask a spatial question.
从街道差异到区域洞察，让空间事实成为答案。|Turn street-level differences into area insights grounded in spatial facts.
概括所选诊断范围的公共空间环境优势与短板，并说明数据限制|Summarize public-space strengths and weaknesses in the assessment area, and explain data limitations
城市体检评价基线|Urban Health Assessment Baseline
配置并运行体检|Configure & Run Assessment
问题定位与复核|Findings & Review
现有基线|Existing Baseline
当前成果|Current Results
体检流程|Assessment Workflow
创建时间|Created At
继续工作|Continue
继续已有任务|Continue Existing Task
刷新任务|Refresh Tasks
范围与特征|Scope & Features
诊断已保存|Assessment Saved
任务名称与计算口径|Task Name & Calculation Criteria
从诊断，走向方案比较。|From Diagnosis to Plan Comparison.
任务保存后，可在这里建立同口径对照与样本核验。|After saving a task, establish comparable records and review samples here.
为诊断提供补充空间证据|Supplementary spatial evidence for assessment
让一次体检，形成一项可追溯任务。|Make Every Assessment Traceable.
每项任务，都保留范围与依据。|Every task retains its area and evidence.
先在地图圈定范围|Select an Area on the Map First
延续本次诊断范围|Keep the Assessment Area
配置诊断任务 →|Configure Assessment →
从一个区域开始体检|Start with an Area
诊断一片公共空间。|Assess a Public Space.
01 / 选择重点|01 / CHOOSE A FOCUS
02 / 确定范围|02 / DEFINE THE AREA
01 / 选择治理场景|01 / CHOOSE A GOVERNANCE FOCUS
02 / 固定研究范围|02 / FIX THE STUDY AREA
URBAN PULSE / 诊断任务工作台|URBAN PULSE / DIAGNOSTIC WORKSPACE
CHECKUP / 从治理问题到可解释报告|ASSESSMENT / FROM QUESTION TO EXPLAINABLE REPORT
TASKS / 可继续的诊断工作|TASKS / CONTINUE YOUR ASSESSMENTS
任务 / 区域|Task / Area
最近任务 ·|Recent Tasks ·
已有方案对照|Existing Comparisons
创建首项任务|Create First Assessment
进入实证评估|Open Validation
全库数据基线|Database-wide Baseline
查看计算依据|View Methods
计算口径与适用范围|Calculation Criteria & Scope
相对优势|Relative Strengths
需要关注|Needs Review
改善情景|Improvement Scenario
天空开阔|Sky Openness
从一个治理问题，走完一次城市体检。|From One Governance Question to a Complete Assessment.
选择场景与范围，运行诊断|Choose a focus and area, then run the assessment
联看空间、空气与人口服务|Combine public space, air quality, population and services
看绿视、开敞与通透差异|Explore green view, openness and visibility
定位空气评价薄弱片区|Find lower-scoring air-quality areas
核对人口与生活服务供给|Review Population & Local Services
行政区、自绘或导入范围|District, drawn or imported area
环境诊断的气象背景参考|Weather context for environmental diagnosis
基于空间事实的AI解释|AI insights grounded in spatial facts
正式道路与空间数据链路|Road and spatial data services
自然语言解析与答案组织|Natural-language interpretation and response generation
街段单项评分、数据来源与行政边界|Street metrics, source information and district boundaries
栅格人口、本地地点与空间观察单元|Population rasters, local services and observation cells
自然语言问题、地图范围与受控空间工具返回值|Natural-language questions, map area and controlled spatial-tool results
检索本地地点并核对名称、位置与类型|Find local places and review their names, locations and categories
本地知识库检索、事实引用与受控回答|Local knowledge retrieval, fact citation and grounded responses
健康地图、路线、区域与多尺度可视化|Health maps, routes, areas and multiscale visualization
人居环境联合诊断|Joint Living Environment Diagnosis
公共空间问题初筛|Public Space Screening
步行可达性补充分析|Supplementary Walking Accessibility Analysis
人口与地点供给筛查|Population & Service Screening
环境友好出行应用|Environment-Friendly Travel
服务设施现场复核准备|Service Facility Field Review Preparation
指标响应的改善情景|Metric-Response Scenarios
评价口径与可解释性|Assessment Methods & Explainability
本模块的体检用途|Assessment Purpose
进入对应诊断任务|Open Related Assessment
当前范围围合度大于3的街段|Street segments with enclosure scores above 3 in the current area
广州市各行政区综合评分排名|Guangzhou District Composite Score Rankings
环境评价网格 / 指标贡献 / 情景响应|Assessment Cells / Metric Contributions / Scenario Responses
供给低值单元 / 配置假设 / 同域比较|Low-Provision Units / Allocation Assumptions / Same-Area Comparison
低值网格 / 指标差距 / 样本复核|Low-Scoring Cells / Metric Gaps / Sample Review
这里将形成场景值、问题网格、指标贡献与复核清单。任务会保存，可继续比较方案。|Generate assessment scores, priority cells, metric contributions and a review list. Tasks are saved so you can continue comparing plans.
针对公共空间、空气评价和服务供给定位街区短板，联合体检分开解释两个环境维度。|Locate neighborhood weaknesses in public space, air quality and service provision. Joint assessment explains public space and air quality separately.
环境友好出行、步行覆盖与服务配置是后续应用，不将评分情景当作已完成工程成效。|Friendly travel, walking coverage and service allocation are follow-up applications. Score scenarios are not completed construction outcomes.
运行诊断后，场景、参数、结果与方案会保存在同一任务中，方便继续复核和输出报告。|After assessment, the focus, settings, results and plans are saved in one task for continued review and reporting.
固定场景、范围与规则，定位问题网格，再比较方案和记录实证。|Fix the focus, area and rules, locate priority cells, then compare plans and record validation.
选定场景与区域，生成问题清单、比较改善假设，再将复核与实证附入成果。|Select a focus and area, generate findings, compare improvement assumptions, then attach review and validation records.
所选单元关联街道、绿地、人口、服务和建筑背景，保留AI解读与评价依据。|Link the selected unit to street, green-area, population, service and building context, retaining AI insights and assessment methods.
选择问题单元、读取同域证据、AI联合解读并比较方案|Select a unit, load same-area evidence, request AI insights and compare plans
二维网格、三维关注标记、方案响应与独立复核记录|2D Cells, 3D Attention Markers, Scenario Responses & Independent Review
计算步行等时范围并查看服务覆盖|Calculate a walking isochrone and review service coverage
固定范围、指标增量与原评分基线|Fixed area, metric increments and original score baseline
计算并对照路线距离和沿线环境表现|Calculate and compare route distances and environmental performance
查看气象背景，为环境评价补充解释条件|Explore weather context to support environmental interpretation
比较假设前后的评分变化，定位响应街段|Compare assumed score changes and locate affected segments
比较人口需求与地点供给，定位需复核单元|Compare population needs and service provision to identify units for review
先查询再解读，核对位置、数值及数据限制|Query first, then interpret, checking locations, values and limitations
核对分数怎样形成，以及哪些结论依赖估算|Review how scores are formed and which findings depend on estimates
汇总街段指标与来源，在结果区建立诊断任务|Summarize street metrics and sources, then create an assessment from the results
切换指标、点击道路，区分原始评价与邻近估算|Switch metrics and select streets, distinguishing original assessments from nearby estimates
固定范围后按所选场景重算；任务页也可使用自定义区域。|Recalculate within a fixed area using the selected focus. Custom areas are also supported.
在服务供给任务中保留基线，比较增配假设与导出候选清单|Retain the baseline, compare additional-service assumptions and export candidates
任务页将A/B情景绑定同一基线；不是工程成效或成本预测|A/B alternatives share one baseline; they are not construction-outcome or cost forecasts
为供给低值单元补充设施复核线索，容量需另外核实|Add facility-review leads for low-provision units. Capacity requires separate verification.
把环境诊断应用到出行选择；结果不代表个体医疗建议|Apply environmental assessment to travel choices. Results are not individual medical advice.
在已诊断范围设定指标变化，比较评分响应与影响街段。|Set metric changes within the assessed area, then compare score responses and affected streets.
将同一范围传入任务、GeoAI与改善情景，避免跨范围比较|Use the same area in assessments, GeoAI and improvement scenarios to avoid mismatched comparisons
核对供给低值单元周边的可达范围，不将直线邻近视为实际可达|Review accessibility around low-provision units. Straight-line proximity is not actual accessibility.
查看建筑、街道、绿地与体检结果的空间关系，点选对象查看指标|Explore spatial relationships between buildings, streets, green areas and assessment results. Select objects to view metrics.
帮助理解公共空间与环境短板，继续区域诊断；不据此判定建筑结构安全|Explore public-space and environmental weaknesses, then continue area diagnosis. This does not determine structural safety.
在地图拖出矩形，或依次点击两个对角，再分析所选范围。二维与三维使用同一份选区，移动地图不会改变它。|Drag a rectangle or select two opposite corners, then analyze the area. 2D and 3D share the same selection, which stays fixed when the map moves.
拖动或两次点选 · Esc 取消|Drag or select two corners · Esc to cancel
选择行政区、矩形框选，或直接分析当前地图。|Choose a district, draw a rectangle or analyze the current map extent.
当前地图范围 · 提交时|Current map extent · At submission
范围已复制，可粘贴到其他分析中|Area copied. Paste it into another analysis.
复制未成功，请使用下载范围|Copy failed. Download the area instead.
无法保留诊断范围，请缩小范围或检查浏览器存储权限。|Unable to retain this area. Reduce its size or check browser storage permissions.
本机记录未保存，请先导出JSON以免丢失。|Local record not saved. Export JSON to avoid losing it.
规则评分情景，用于决策比较，不是工程实际成效、医学风险或节能减排实测值。|Rule-based scoring scenarios support comparison; they do not measure construction outcomes, medical risk or energy and emissions savings.
哪些人口观察单元需要核对服务配置？|Which population cells need a service-provision review?
哪些街段周边的公共空间需要优先改善？|Which street segments need public-space improvements first?
环境评价的薄弱区域与主要指标在哪里？|Where are the lower-scoring areas, and which metrics drive them?
形态、视觉与污染因子|Urban form, visual and pollution factors
返回完整范围|Show Full Area
地图已就绪|Map ready
三维中心点|3D center
配置地点|Added Services
复核提示|Review Guidance
需优先复核|Priority review
样本满足规则|Meets sample criteria
基线|Baseline
方案|Plan
完整范围|Full Area
上拉展开|Swipe up to expand
下拉缩小|Swipe down to collapse
收起面板，返回地图|Close panel and return to map
缩小分析面板|Collapse analysis panel
展开分析面板|Expand analysis panel
三维道路|3D roads
处/万人|locations / 10,000 people
分|pts
`.trim().split('\n').filter(line=>line.includes('|')).map(line=>{const i=line.indexOf('|');return [line.slice(0,i),line.slice(i+1)]})) as Record<string,string>
