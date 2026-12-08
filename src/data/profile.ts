/**
 * 个人主页初始种子数据（首次初始化数据库时自动写入 D1）
 * 后续可直接在网页后台 /admin 在线编辑、增删，无需改代码。
 */

export interface LinkItem {
  label: string;
  href: string;
}

export interface UpdateItem {
  date: string;
  text: string;
}

export interface PhotoItem {
  title: string;
  place: string;
  date: string;
  note: string;
  src: string;
}

export interface LifeRow {
  label: string;
  content: string;
}

export interface ExperienceItem {
  period: string;
  role: string;
  org: string;
  desc: string;
}

export const profile = {
  name: '张毅',
  englishName: 'Yi Zhang',
  avatar: '/images/avatar.jpg', // 可在后台 /admin「个人资料」直接上传替换为你自己的生活照
  city: '北京',
  shortBio: '北科大信息与计算科学本科，已直博中科院大学信工所；做算法与全栈，也喜欢记录生活。',
  email: 'zhangyiyi191@163.com',
  siteTitle: '张毅 — 个人主页',
  siteDescription: '张毅的个人主页：算法与全栈项目、科研记录、随拍与日常随笔。',

  intro: [] as string[],

  updates: [
    {
      date: '2026.10',
      text: '加入实感字节担任算法工程师实习生，负责深度图到骨架图的骨架细化与时序抖动抑制优化。',
    },
    {
      date: '2026.09',
      text: '完成 UltraGCN 次模函数采样优化研究，相关论文已投稿 IEEE TKDE（CCF A 类期刊）。',
    },
    {
      date: '2026.08',
      text: '主导设计并上线计算机设计大赛大模型全栈项目，获国家级三等奖。',
    },
    {
      date: '2026.06',
      text: '已直博录取至中国科学院大学信息工程研究所。',
    },
  ] as UpdateItem[],

  photos: [
    {
      title: '傍晚的江边',
      place: '示例照片 · 可在后台替换',
      date: '2026.10',
      note: '登录 /admin 进入「随拍」即可直接上传你自己的生活照片并删掉示例图。',
      src: '/images/gallery-river.jpg',
    },
    {
      title: '清晨山雾',
      place: '示例照片 · 可在后台替换',
      date: '2026.10',
      note: '支持点击放大查看原图与拍摄说明。',
      src: '/images/gallery-mountain.jpg',
    },
    {
      title: '午后书桌',
      place: '示例照片 · 可在后台替换',
      date: '2026.09',
      note: '可用来放你的桌搭、旅行或日常碎片。',
      src: '/images/gallery-coffee.jpg',
    },
    {
      title: '雨后街角',
      place: '示例照片 · 可在后台替换',
      date: '2026.07',
      note: '所有新上传的照片都会直接保存在 Cloudflare R2 图床中。',
      src: '/images/gallery-alley.jpg',
    },
  ] as PhotoItem[],

  lifeRows: [
    {
      label: '方向',
      content: '平时对图神经网络、视觉算法后处理以及能落地的全栈工具都很感兴趣，喜欢把理论做成真正跑得起来的系统。',
    },
    {
      label: '荣誉',
      content:
        '国家励志奖学金、美国大学生数学建模竞赛 H 奖、中国计算机设计大赛国家级三等奖、高教社杯数模 / 统计建模 / 大学生数学竞赛 / 蓝桥杯 / 正大杯北京市二等奖、北京科技大学三好学生。',
    },
    {
      label: '日常爱好',
      content: '（这里是占位示例：登录 /admin 进入「个人资料」，可以随时改成你平时喜欢的运动、摄影、书影音或游戏。）',
    },
  ] as LifeRow[],

  experience: [
    {
      period: '2026.10 — 至今',
      role: '算法工程师（实习）',
      org: '实感字节 · 北京',
      desc: '负责深度图到骨架图提取算法的后处理模块优化：施加几何与结构限制提升骨架细化拓扑准确性；基于关节角度、骨骼长度及相邻/历史帧关系设计抖动抑制与平滑策略。',
    },
    {
      period: '2025.09 — 2026.09',
      role: '科研核心成员',
      org: '图神经网络推荐系统优化项目',
      desc: '与导师合作运用次模函数优化理论改进 UltraGCN 的采样与聚合模块，提升推荐多样性，在 Recall 与 Coverage 指标上表现领先；成果论文正投递 IEEE TKDE（CCF A 类期刊）。',
    },
    {
      period: '2023.09 — 至今',
      role: '信息与计算科学 · 本科（10/50）',
      org: '北京科技大学 → 中国科学院大学信息工程研究所（直博）',
      desc: '主修信息与计算科学，获国家励志奖学金、校三好学生及多项国家级与北京市级学科竞赛奖项，现已直博至中科院大学信工所。',
    },
  ] as ExperienceItem[],

  toolbox: [
    'Python / PyTorch / Node.js / React / TypeScript',
    '图神经网络 / 算法优化 / 知识图谱 / 全栈开发',
  ],

  links: [
    { label: 'GitHub', href: 'https://github.com/fate04-ch' },
  ] as LinkItem[],

  lastUpdated: '2026.12',
};
