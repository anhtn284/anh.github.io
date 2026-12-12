/* Dữ liệu game: đồ, chủ đề thử thách, hình dán, câu thoại. */
'use strict';
const DATA = (() => {
  // tags = chủ đề mà món đồ phù hợp; special = phải mở khóa
  const ITEMS = {
    dress: [
      { id: 'basic', name: 'váy tím', tags: [] },
      { id: 'swim', name: 'đồ bơi', tags: ['beach'] },
      { id: 'rain', name: 'áo mưa', tags: ['rain'] },
      { id: 'winter', name: 'áo bông', tags: ['snow'] },
      { id: 'pajama', name: 'đồ ngủ', tags: ['sleep'] },
      { id: 'school', name: 'đồng phục', tags: ['school'] },
      { id: 'sport', name: 'đồ thể thao', tags: ['sport'] },
      { id: 'party', name: 'váy xòe', tags: ['party'] },
      { id: 'gown', name: 'váy công chúa', tags: ['royal'] },
      { id: 'mermaid', name: 'váy tiên cá', tags: ['beach', 'royal'], special: true },
      { id: 'magic', name: 'váy phép thuật', tags: ['party', 'royal'], special: true },
      { id: 'rainbow', name: 'váy cầu vồng', tags: ['party'], special: true },
    ],
    shoes: [
      { id: 'sandal', name: 'dép xăng-đan', tags: ['beach'] },
      { id: 'rainboot', name: 'ủng đi mưa', tags: ['rain'] },
      { id: 'snowboot', name: 'bốt lông', tags: ['snow'] },
      { id: 'bunny', name: 'dép thỏ', tags: ['sleep'] },
      { id: 'maryjane', name: 'giày búp bê', tags: ['school', 'party'] },
      { id: 'sneaker', name: 'giày thể thao', tags: ['sport', 'school'] },
      { id: 'glass', name: 'giày pha lê', tags: ['royal'] },
    ],
    head: [
      { id: 'sunhat', name: 'mũ rơm', tags: ['beach'] },
      { id: 'rainhat', name: 'mũ đi mưa', tags: ['rain'] },
      { id: 'beanie', name: 'mũ len', tags: ['snow'] },
      { id: 'nightcap', name: 'mũ ngủ', tags: ['sleep'] },
      { id: 'ribbon', name: 'nơ đỏ', tags: ['school', 'party'] },
      { id: 'headband', name: 'băng đô', tags: ['sport'] },
      { id: 'partyhat', name: 'mũ sinh nhật', tags: ['party'] },
      { id: 'tiara', name: 'vương miện', tags: ['royal'] },
      { id: 'catears', name: 'tai mèo', tags: ['party'], special: true },
      { id: 'unicorn', name: 'sừng kỳ lân', tags: ['royal', 'party'], special: true },
      { id: 'flowers', name: 'vòng hoa', tags: ['royal', 'beach'], special: true },
    ],
    hand: [
      { id: 'bucket', name: 'xô cát', tags: ['beach'] },
      { id: 'umbrella', name: 'cái ô', tags: ['rain'] },
      { id: 'cocoa', name: 'ca cacao nóng', tags: ['snow'] },
      { id: 'teddy', name: 'gấu bông', tags: ['sleep'] },
      { id: 'book', name: 'quyển sách', tags: ['school'] },
      { id: 'ball', name: 'quả bóng', tags: ['sport'] },
      { id: 'balloon', name: 'bóng bay', tags: ['party'] },
      { id: 'wand', name: 'đũa phép', tags: ['royal'] },
      { id: 'kitten', name: 'mèo con', tags: ['sleep'], special: true },
      { id: 'starwand', name: 'gậy ngôi sao', tags: ['royal', 'party'], special: true },
      { id: 'lollipop', name: 'kẹo cầu vồng', tags: ['party'], special: true },
    ],
  };
  const CATS = [
    { id: 'hair', icon: '💇‍♀️', name: 'Tóc' },
    { id: 'dress', icon: '👗', name: 'Váy áo' },
    { id: 'shoes', icon: '👟', name: 'Giày' },
    { id: 'head', icon: '🎀', name: 'Mũ nơ' },
    { id: 'hand', icon: '🧸', name: 'Cầm tay' },
  ];
  const SCORED = ['dress', 'shoes', 'head', 'hand'];

  // Thử thách: tag = chủ đề, ideal = bộ đồ mẫu (để dạy bé), reward = đồ mở khóa khi đạt 3 sao
  const STAGES = [
    { id: 'beach', icon: '☀️', name: 'Đi biển', scene: 'beach', weather: null,
      intro: 'Hôm nay Mi đi biển! Bé chọn đồ đi biển cho Mi nhé!', clue: '☀️🌊🐚',
      ideal: { dress: 'swim', shoes: 'sandal', head: 'sunhat', hand: 'bucket' },
      sticker: 'beach', gold: 'g-beach', reward: ['dress', 'mermaid'] },
    { id: 'rain', icon: '☔', name: 'Trời mưa', scene: 'rain', weather: 'rain',
      intro: 'Ôi, trời mưa rồi! Mi cần đồ gì để không bị ướt nhỉ?', clue: '🌧️☔💧',
      ideal: { dress: 'rain', shoes: 'rainboot', head: 'rainhat', hand: 'umbrella' },
      sticker: 'rain', gold: 'g-rain', reward: ['head', 'catears'] },
    { id: 'snow', icon: '❄️', name: 'Tuyết rơi', scene: 'snow', weather: 'snow',
      intro: 'Brrr, tuyết rơi lạnh quá! Bé giúp Mi mặc thật ấm nhé!', clue: '❄️⛄🥶',
      ideal: { dress: 'winter', shoes: 'snowboot', head: 'beanie', hand: 'cocoa' },
      sticker: 'snow', gold: 'g-snow', reward: ['hand', 'kitten'] },
    { id: 'sleep', icon: '🌙', name: 'Đi ngủ', scene: 'night', weather: null,
      intro: 'Tối rồi, Mi buồn ngủ quá. Bé chọn đồ đi ngủ cho Mi nhé!', clue: '🌙⭐😴',
      ideal: { dress: 'pajama', shoes: 'bunny', head: 'nightcap', hand: 'teddy' },
      sticker: 'sleep', gold: 'g-sleep', reward: ['head', 'unicorn'] },
    { id: 'school', icon: '🎒', name: 'Đi học', scene: 'school', weather: null,
      intro: 'Sáng nay Mi đi học! Bé chọn đồ đi học cho Mi nhé!', clue: '🏫✏️📚',
      ideal: { dress: 'school', shoes: 'maryjane', head: 'ribbon', hand: 'book' },
      sticker: 'school', gold: 'g-school', reward: ['hand', 'starwand'] },
    { id: 'sport', icon: '⚽', name: 'Thể thao', scene: 'sport', weather: null,
      intro: 'Mi đi đá bóng nè! Mặc đồ gì để chạy thật nhanh nhỉ?', clue: '⚽🏃‍♀️🥇',
      ideal: { dress: 'sport', shoes: 'sneaker', head: 'headband', hand: 'ball' },
      sticker: 'sport', gold: 'g-sport', reward: ['dress', 'magic'] },
    { id: 'party', icon: '🎂', name: 'Sinh nhật', scene: 'party', weather: null,
      intro: 'Hôm nay sinh nhật Mi! Bé chọn đồ đi tiệc thật xinh nhé!', clue: '🎂🎈🎁',
      ideal: { dress: 'party', shoes: 'maryjane', head: 'partyhat', hand: 'balloon' },
      sticker: 'party', gold: 'g-party', reward: ['dress', 'rainbow'] },
    { id: 'royal', icon: '👑', name: 'Dạ hội', scene: 'castle', weather: 'sparkle',
      intro: 'Mi được mời dự dạ hội ở lâu đài! Bé biến Mi thành công chúa nhé!', clue: '🏰👑✨',
      ideal: { dress: 'gown', shoes: 'glass', head: 'tiara', hand: 'wand' },
      sticker: 'royal', gold: 'g-royal', reward: ['head', 'flowers'] },
  ];

  // Sổ hình dán: 8 chủ đề + 8 vàng (3 sao) + 8 quà mỗi ngày
  const STICKERS = [
    { id: 'beach', e: '🐚', name: 'vỏ sò' }, { id: 'rain', e: '🌈', name: 'cầu vồng' }, { id: 'snow', e: '⛄', name: 'người tuyết' },
    { id: 'sleep', e: '🌙', name: 'mặt trăng' }, { id: 'school', e: '✏️', name: 'bút chì' }, { id: 'sport', e: '🏅', name: 'huy chương' },
    { id: 'party', e: '🎂', name: 'bánh kem' }, { id: 'royal', e: '👑', name: 'vương miện' },
    { id: 'g-beach', e: '🐬', name: 'cá heo', gold: true }, { id: 'g-rain', e: '🐸', name: 'ếch xanh', gold: true },
    { id: 'g-snow', e: '🐧', name: 'chim cánh cụt', gold: true }, { id: 'g-sleep', e: '🦉', name: 'cú mèo', gold: true },
    { id: 'g-school', e: '🐞', name: 'bọ rùa', gold: true }, { id: 'g-sport', e: '🦋', name: 'bươm bướm', gold: true },
    { id: 'g-party', e: '🦄', name: 'kỳ lân', gold: true }, { id: 'g-royal', e: '🐉', name: 'rồng con', gold: true },
    { id: 'd1', e: '🐰', name: 'thỏ con', daily: true }, { id: 'd2', e: '🐼', name: 'gấu trúc', daily: true },
    { id: 'd3', e: '🦊', name: 'cáo con', daily: true }, { id: 'd4', e: '🐥', name: 'gà con', daily: true },
    { id: 'd5', e: '🐳', name: 'cá voi', daily: true }, { id: 'd6', e: '🍓', name: 'dâu tây', daily: true },
    { id: 'd7', e: '🧁', name: 'bánh ngọt', daily: true }, { id: 'd8', e: '🌸', name: 'hoa anh đào', daily: true },
  ];

  const PRAISE = ['Xinh quá!', 'Đẹp ghê!', 'Dễ thương quá!', 'Mi thích lắm!', 'Hay quá!', 'Woa!'];
  const RIGHT = ['Đúng rồi!', 'Giỏi quá!', 'Chuẩn luôn!', 'Bé giỏi ghê!'];

  const all = () => [].concat(...Object.values(ITEMS));
  const find = (cat, id) => (ITEMS[cat] || []).find(i => i.id === id);
  return { ITEMS, CATS, SCORED, STAGES, STICKERS, PRAISE, RIGHT, all, find };
})();
