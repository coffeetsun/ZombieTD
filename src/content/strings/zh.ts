/** Every word the player sees. Keys in English, values in Simplified Chinese. `{name}` marks are filled in by `fill`. */
export const S = {
  title: '末日',

  newGame: '新游戏',
  continue: '继续',
  saves: '存档',
  importSave: '导入存档',
  backToTitle: '返回标题',
  load: '载入',
  export: '导出',
  remove: '删除',
  download: '下载文件',
  copy: '复制',
  cancel: '取消',
  confirmRemove: '确认删除',
  removeWarning: '删除后无法恢复。',

  saveName: '第{n}个存档',
  saveLine: '{name} · 第{day}天 · {time}',
  playedHours: '{h}小时{m}分钟',
  playedMinutes: '{m}分钟',

  imported: '存档已导入。',
  copied: '已复制。',
  copyFailed: '无法复制，请改用下载文件。',
  notSaved: '进度没有保存成功。',
  actionFailed: '出错了，请再试一次。',
  readFailed: '暂时读不到存档，存档可能还在。请重试。',
  retry: '重试',
  missing: '找不到这个存档。',
  notASave: '这个文件不是本游戏的存档。',
  damaged: '这个存档不完整或已损坏，无法读取。',
  fromNewerVersion: '这个存档来自更新版本的游戏，请先更新游戏。',

  storageOff: '无法使用本机存储，进度将不会保存。请检查是否开启了无痕浏览。',
  noWebgl: '这台设备无法显示3D画面。请更新系统或浏览器后再试。',

  version: '版本 {version}',
  credits: '© OpenStreetMap contributors, Overture Maps Foundation',
} as const;
