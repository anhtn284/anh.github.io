/* Dữ liệu game: đồ, chủ đề thử thách, hình dán, câu thoại. */
'use strict';
const DATA = (() => {
  // tags = chủ đề mà món đồ phù hợp; special = phải mở khóa
  // tags = chủ đề phù hợp; reward = quà 3 sao của thử thách; price = giá (xu) trong cửa hàng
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
      // quà thử thách (đẹp hơn)
      { id: 'mermaid', name: 'váy tiên cá', tags: ['beach', 'royal'], reward: true },
      { id: 'rainbow', name: 'váy cầu vồng', tags: ['party'], reward: true },
      { id: 'icequeen', name: 'váy công chúa băng giá', tags: ['royal', 'snow'], reward: true },
      { id: 'moon', name: 'váy ánh trăng', tags: ['royal', 'party'], reward: true },
      { id: 'sakura', name: 'váy hoa anh đào', tags: ['party'], reward: true },
      { id: 'magic', name: 'váy phép thuật', tags: ['party', 'royal'], reward: true },
      { id: 'cupcake', name: 'váy bánh kem', tags: ['party'], reward: true },
      { id: 'golden', name: 'váy nữ hoàng vàng', tags: ['royal'], reward: true },
      // cửa hàng
      { id: 'polka', name: 'váy chấm bi', tags: ['party'], price: 20 },
      { id: 'strawberry', name: 'váy dâu tây', tags: ['party'], price: 20 },
      { id: 'candy', name: 'váy kẹo ngọt', tags: ['party'], price: 25 },
      { id: 'aodai', name: 'áo dài đỏ', tags: ['party'], price: 25 },
      { id: 'yukata', name: 'áo yukata', tags: ['party'], price: 30 },
      { id: 'swan', name: 'váy thiên nga', tags: ['royal', 'party'], price: 30 },
      { id: 'butterfly', name: 'váy cánh bướm', tags: ['party', 'royal'], price: 35 },
      { id: 'fairy', name: 'váy nàng tiên', tags: ['royal', 'party'], price: 40 },
    ],
    top: [
      { id: 'tee', name: 'áo phông', tags: ['sport', 'beach'] },
      { id: 'tank', name: 'áo hai dây', tags: ['beach'] },
      { id: 'blouse', name: 'áo sơ mi nơ', tags: ['school', 'party'] },
      { id: 'sweater', name: 'áo len', tags: ['snow'] },
      { id: 'hoodie', name: 'áo nỉ có mũ', tags: ['snow', 'sport'] },
      { id: 'lace', name: 'áo ren', tags: ['party'] },
    ],
    bottom: [
      { id: 'overalls', name: 'quần yếm đỏ', tags: ['school', 'sport'], gift: true },
      { id: 'jeans', name: 'quần bò', tags: [] },
      { id: 'shorts', name: 'quần đùi', tags: ['beach', 'sport'] },
      { id: 'pleated', name: 'chân váy xếp ly', tags: ['school'] },
      { id: 'tutu', name: 'chân váy tutu', tags: ['party'] },
      { id: 'warm', name: 'quần ấm', tags: ['snow'] },
      { id: 'leggings', name: 'quần ôm', tags: ['sport'] },
    ],
    shoes: [
      { id: 'sandal', name: 'dép xăng-đan', tags: ['beach'] },
      { id: 'rainboot', name: 'ủng đi mưa', tags: ['rain'] },
      { id: 'snowboot', name: 'bốt lông', tags: ['snow'] },
      { id: 'bunny', name: 'dép thỏ', tags: ['sleep'] },
      { id: 'maryjane', name: 'giày búp bê', tags: ['school', 'party'] },
      { id: 'sneaker', name: 'giày thể thao', tags: ['sport', 'school'] },
      { id: 'glass', name: 'giày pha lê', tags: ['royal'] },
      { id: 'ballet', name: 'giày ba lê', tags: ['party', 'royal'], price: 10 },
      { id: 'geta', name: 'guốc gỗ', tags: [], price: 10 },
      { id: 'bowheels', name: 'giày nơ tím', tags: ['party', 'royal'], price: 15 },
      { id: 'sparkle', name: 'bốt lấp lánh', tags: ['snow', 'party'], price: 15 },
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
      { id: 'starclips', name: 'kẹp tóc ngôi sao', tags: ['party', 'school'], price: 10 },
      { id: 'beret', name: 'mũ nồi đỏ', tags: ['school'], price: 10 },
      { id: 'hairflower', name: 'hoa cài tóc', tags: ['party'], price: 10 },
      { id: 'bunnyband', name: 'bờm tai thỏ', tags: ['party', 'sleep'], price: 15 },
      { id: 'catears', name: 'tai mèo', tags: ['party'], price: 15 },
      { id: 'flowers', name: 'vòng hoa', tags: ['royal', 'beach'], price: 15 },
      { id: 'unicorn', name: 'sừng kỳ lân', tags: ['royal', 'party'], price: 20 },
    ],
    hand: [
      { id: 'bucket', name: 'xô cát', tags: ['beach'] },
      { id: 'umbrella', name: 'cái ô', tags: ['rain'] },
      { id: 'cocoa', name: 'ca cacao nóng', tags: ['snow'] },
      { id: 'teddy', name: 'gấu bông', tags: ['sleep'] },
      { id: 'bunnyplush', name: 'thỏ bông', tags: ['sleep', 'party'] },
      { id: 'book', name: 'quyển sách', tags: ['school'] },
      { id: 'ball', name: 'quả bóng', tags: ['sport'] },
      { id: 'balloon', name: 'bóng bay', tags: ['party'] },
      { id: 'wand', name: 'đũa phép', tags: ['royal'] },
      { id: 'fan', name: 'quạt giấy', tags: [], price: 10 },
      { id: 'handbag', name: 'túi trái tim', tags: ['party'], price: 10 },
      { id: 'lollipop', name: 'kẹo cầu vồng', tags: ['party'], price: 10 },
      { id: 'bouquet', name: 'bó hoa', tags: ['party', 'royal'], price: 15 },
      { id: 'kitten', name: 'mèo con', tags: ['sleep'], price: 20 },
      { id: 'starwand', name: 'gậy ngôi sao', tags: ['royal', 'party'], price: 20 },
    ],
  };
  const CATS = [
    { id: 'hair', icon: '💇‍♀️', name: 'Tóc' },
    { id: 'dress', icon: '👗', name: 'Váy' },
    { id: 'clothes', icon: '👚', name: 'Áo quần' },
    { id: 'shoes', icon: '👟', name: 'Giày' },
    { id: 'head', icon: '🎀', name: 'Mũ nơ' },
    { id: 'hand', icon: '🧸', name: 'Cầm tay' },
  ];
  const SHOP_CATS = [
    { id: 'dress', icon: '👗', name: 'Váy' },
    { id: 'shoes', icon: '👟', name: 'Giày' },
    { id: 'head', icon: '🎀', name: 'Mũ nơ' },
    { id: 'hand', icon: '🧸', name: 'Cầm tay' },
  ];
  // Xu tim: mỗi sao 5 xu, lần đầu được 3 sao thưởng thêm 10 xu, quà mỗi ngày 10 xu, bắt đầu với 20 xu
  const COIN = { perStar: 5, first3: 10, daily: 10, start: 20 };
  const SCORED = ['dress', 'shoes', 'head', 'hand'];

  // Thử thách: tag = chủ đề, ideal = bộ đồ mẫu (để dạy bé), reward = đồ mở khóa khi đạt 3 sao
  const STAGES = [
    { id: 'beach', icon: '☀️', name: 'Đi biển', scene: 'beach', weather: null,
      intro: 'Hôm nay Nhót đi biển! Bé chọn đồ đi biển cho Nhót nhé!', clue: '☀️🌊🐚',
      ideal: { dress: 'swim', shoes: 'sandal', head: 'sunhat', hand: 'bucket' },
      sticker: 'beach', gold: 'g-beach', reward: ['dress', 'mermaid'] },
    { id: 'rain', icon: '☔', name: 'Trời mưa', scene: 'rain', weather: 'rain',
      intro: 'Ôi, trời mưa rồi! Nhót cần đồ gì để không bị ướt nhỉ?', clue: '🌧️☔💧',
      ideal: { dress: 'rain', shoes: 'rainboot', head: 'rainhat', hand: 'umbrella' },
      sticker: 'rain', gold: 'g-rain', reward: ['dress', 'rainbow'] },
    { id: 'snow', icon: '❄️', name: 'Tuyết rơi', scene: 'snow', weather: 'snow',
      intro: 'Brrr, tuyết rơi lạnh quá! Bé giúp Nhót mặc thật ấm nhé!', clue: '❄️⛄🥶',
      ideal: { dress: 'winter', shoes: 'snowboot', head: 'beanie', hand: 'cocoa' },
      sticker: 'snow', gold: 'g-snow', reward: ['dress', 'icequeen'] },
    { id: 'sleep', icon: '🌙', name: 'Đi ngủ', scene: 'night', weather: null,
      intro: 'Tối rồi, Nhót buồn ngủ quá. Bé chọn đồ đi ngủ cho Nhót nhé!', clue: '🌙⭐😴',
      ideal: { dress: 'pajama', shoes: 'bunny', head: 'nightcap', hand: 'teddy' },
      sticker: 'sleep', gold: 'g-sleep', reward: ['dress', 'moon'] },
    { id: 'school', icon: '🎒', name: 'Đi học', scene: 'school', weather: null,
      intro: 'Sáng nay Nhót đi học! Bé chọn đồ đi học cho Nhót nhé!', clue: '🏫✏️📚',
      ideal: { dress: 'school', shoes: 'maryjane', head: 'ribbon', hand: 'book' },
      sticker: 'school', gold: 'g-school', reward: ['dress', 'sakura'] },
    { id: 'sport', icon: '⚽', name: 'Thể thao', scene: 'sport', weather: null,
      intro: 'Nhót đi đá bóng nè! Mặc đồ gì để chạy thật nhanh nhỉ?', clue: '⚽🏃‍♀️🥇',
      ideal: { dress: 'sport', shoes: 'sneaker', head: 'headband', hand: 'ball' },
      sticker: 'sport', gold: 'g-sport', reward: ['dress', 'magic'] },
    { id: 'party', icon: '🎂', name: 'Sinh nhật', scene: 'party', weather: null,
      intro: 'Hôm nay sinh nhật Nhót! Bé chọn đồ đi tiệc thật xinh nhé!', clue: '🎂🎈🎁',
      ideal: { dress: 'party', shoes: 'maryjane', head: 'partyhat', hand: 'balloon' },
      sticker: 'party', gold: 'g-party', reward: ['dress', 'cupcake'] },
    { id: 'royal', icon: '👑', name: 'Dạ hội', scene: 'castle', weather: 'sparkle',
      intro: 'Nhót được mời dự dạ hội ở lâu đài! Bé biến Nhót thành công chúa nhé!', clue: '🏰👑✨',
      ideal: { dress: 'gown', shoes: 'glass', head: 'tiara', hand: 'wand' },
      sticker: 'royal', gold: 'g-royal', reward: ['dress', 'golden'] },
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

  const PRAISE = ['Xinh quá!', 'Đẹp ghê!', 'Dễ thương quá!', 'Nhót thích lắm!', 'Hay quá!', 'Woa!'];
  const RIGHT = ['Đúng rồi!', 'Giỏi quá!', 'Chuẩn luôn!', 'Bé giỏi ghê!'];

  const all = () => [].concat(...Object.values(ITEMS));
  const find = (cat, id) => (ITEMS[cat] || []).find(i => i.id === id);
  return { ITEMS, CATS, SHOP_CATS, COIN, SCORED, STAGES, STICKERS, PRAISE, RIGHT, all, find };
})();
