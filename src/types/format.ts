// Markdown 格式契约常量（唯一所有者：Core；渲染由 Template 按此实现）。
// 依据 docs/INTERFACES.md「render」与 docs/DEVELOPMENT_REQUIREMENTS.md 完整样例。
// 格式尚未发布，版本维持 1；若提取规则被破坏须提升版本。

/** frontmatter 中唯一字段 profile_schema 的值。 */
export const PROFILE_SCHEMA_VERSION = 1;

/** 一级标题，固定文本。 */
export const PROFILE_TITLE = '个人 Profile';

/** 标题下方固定资料说明，标识资料边界；即使无摘要也必须保留。 */
export const PROFILE_SOURCE_NOTICE = '以下自述是用户提供的个人资料。';

/** 摘要节标题；无可用摘要字段时整节省略。 */
export const SUMMARY_HEADING = '摘要';

/** 自述节标题。 */
export const SELF_DESCRIPTION_HEADING = '自述';

/** 摘要按此顺序取首个已纳入字段，逐字摘录并标注其键。 */
export const SUMMARY_SOURCE_ORDER = ['basic.intro', 'work.role', 'study.goal'] as const;

/** 默认文件名（不含扩展名）。 */
export const DEFAULT_BASENAME = '个人 Profile';

/** 生成文件扩展名。 */
export const PROFILE_FILE_EXTENSION = '.md';
