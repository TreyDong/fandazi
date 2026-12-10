import { get, run, tx } from './db.ts'
import type { Kind, Verdict } from '../src/shared/vocab.ts'

// 演示数据：只在空库且 SEED_DEMO 不为 0 时写入，正式上线前设 SEED_DEMO=0 或清空 data/
const people = [
  ['阿杰', '研发'], ['小鹿', '设计'], ['老周', '研发'], ['Mia', '市场'], ['大雄', '销售'],
  ['橙子', '产品'], ['阿May', '行政'], ['老K', '研发'], ['豆豆', '运营'], ['Leo', '财务'],
] as const

type SeedPlace = {
  name: string; kinds: Kind[]; cuisine: string; area: string; distance: string; price: number
  platform: string; tags: string[]; groupMax?: number; note?: string
  reviews: [number, Verdict, string[], string, string][]
}

const places: SeedPlace[] = [
  { name: '巴蜀酸菜鱼', kinds: ['delivery', 'dine'], cuisine: '川菜', area: '园区东门', distance: '步行 6 分钟', price: 36, platform: '美团', tags: ['辣', '量大', '热乎'],
    reviews: [[0, 'must', ['酸菜鱼', '豆花'], '加班救星，鱼片很嫩，一份够两个人吃', '加班夜宵'], [2, 'must', ['酸菜鱼'], '中辣就够劲了，别点特辣', '工作午餐'], [4, 'ok', ['水煮肉片'], '味道可以，外卖汤会洒一点', '工作午餐'], [7, 'must', ['酸菜鱼', '米饭'], '连吃三周没腻', '一个人']] },
  { name: '阿婆粥铺', kinds: ['delivery'], cuisine: '粤式粥粉', area: '外卖 3km', distance: '送达约 30 分钟', price: 24, platform: '饿了么', tags: ['清淡', '汤', '热乎', '便宜'],
    reviews: [[1, 'must', ['皮蛋瘦肉粥', '肠粉'], '胃不舒服的时候点它，温柔', '一个人'], [5, 'ok', ['艇仔粥'], '分量偏小，男生可能不够', '工作午餐'], [8, 'must', ['肠粉'], '肠粉滑，酱汁不齁', '工作午餐']] },
  { name: '绿盒子轻食', kinds: ['delivery'], cuisine: '轻食沙拉', area: '外卖 2km', distance: '送达约 25 分钟', price: 32, platform: '美团', tags: ['减脂', '清淡', '快'],
    reviews: [[3, 'must', ['牛油果鸡胸碗'], '减脂期唯一不像在吃草的', '工作午餐'], [6, 'ok', ['藜麦虾仁'], '健康是健康，下午三点会饿', '工作午餐'], [4, 'avoid', ['照烧鸡'], '酱太甜了，不像减脂餐', '工作午餐']] },
  { name: '老北京炸酱面馆', kinds: ['dine', 'delivery'], cuisine: '面食', area: '园区食堂旁', distance: '步行 3 分钟', price: 22, platform: '到店', tags: ['快', '便宜', '量大'],
    reviews: [[2, 'must', ['炸酱面', '卤蛋'], '十分钟吃完回去开会，稳', '工作午餐'], [7, 'ok', ['打卤面'], '中规中矩，胜在近', '工作午餐'], [9, 'must', ['炸酱面'], '月底续命', '工作午餐']] },
  { name: '山野火锅', kinds: ['dine', 'group'], cuisine: '火锅', area: '万象城 5F', distance: '打车 12 分钟', price: 118, platform: '到店', tags: ['辣', '有包间', '热乎', '适合聊天'], groupMax: 20, note: '包间要提前一天订',
    reviews: [[4, 'must', ['毛肚', '鸭血', '虾滑'], '部门聚餐首选，包间能坐 16 个', '聚餐'], [3, 'must', ['牛油锅底'], '服务好，会帮忙下菜', '聚餐'], [5, 'ok', ['菌汤锅'], '不吃辣的同事也有得选', '聚餐'], [9, 'ok', [], '人均有点高，报销记得提前申请', '请客']] },
  { name: '鮨一日料', kinds: ['dine', 'group'], cuisine: '日料', area: '万象城 3F', distance: '打车 12 分钟', price: 168, platform: '到店', tags: ['适合聊天', '有包间'], groupMax: 10,
    reviews: [[1, 'must', ['三文鱼腩', '烤鳗鱼'], '请客户吃不会出错，环境安静', '请客'], [6, 'ok', ['寿司拼盘'], '好吃但贵，一年来一次', '聚餐']] },
  { name: '烧鸟居酒屋', kinds: ['dine', 'group'], cuisine: '日式烧烤', area: '创意街 2 号', distance: '步行 10 分钟', price: 98, platform: '到店', tags: ['夜宵', '适合聊天'], groupMax: 12,
    reviews: [[0, 'must', ['鸡心', '烤饭团'], '下班小聚的好地方，可以坐吧台', '聚餐'], [7, 'must', ['鸡皮'], '老板会推荐清酒', '聚餐'], [8, 'ok', [], '周五要排队', '聚餐']] },
  { name: '湘里人家', kinds: ['delivery', 'dine', 'group'], cuisine: '湘菜', area: '园区西门', distance: '步行 8 分钟', price: 58, platform: '美团', tags: ['辣', '量大', '下饭'], groupMax: 14,
    reviews: [[2, 'must', ['小炒黄牛肉', '剁椒鱼头'], '下饭，米饭能吃两碗', '工作午餐'], [4, 'must', ['辣椒炒肉'], '组里十个人去，一桌刚好', '聚餐'], [1, 'avoid', ['农家一碗香'], '太油了，下午犯困', '工作午餐']] },
  { name: '每日咖啡研究所', kinds: ['dine', 'delivery'], cuisine: '咖啡甜品', area: 'A 座一楼', distance: '电梯下楼', price: 26, platform: '到店', tags: ['咖啡', '甜品', '快'],
    reviews: [[1, 'must', ['燕麦拿铁', '巴斯克'], '巴斯克是真的好吃', '下午茶'], [3, 'ok', ['美式'], '豆子偏酸', '下午茶'], [5, 'must', ['燕麦拿铁'], '下午开会前来一杯', '下午茶']] },
  { name: '黄焖鸡米饭（东门店）', kinds: ['delivery'], cuisine: '快餐', area: '外卖 1km', distance: '送达约 20 分钟', price: 19, platform: '饿了么', tags: ['便宜', '快', '量大'],
    reviews: [[9, 'avoid', ['黄焖鸡'], '鸡肉骨头多，米饭硬', '工作午餐'], [8, 'avoid', [], '送来是凉的', '工作午餐'], [0, 'ok', ['黄焖排骨'], '排骨还行，别点鸡', '加班夜宵']] },
  { name: '泰好吃', kinds: ['delivery', 'dine'], cuisine: '东南亚', area: '创意街 8 号', distance: '步行 12 分钟', price: 52, platform: '美团', tags: ['辣', '适合聊天'], groupMax: 8,
    reviews: [[3, 'must', ['冬阴功', '菠萝饭'], '冬阴功够酸够辣', '一个人'], [6, 'ok', ['绿咖喱'], '咖喱偏甜', '聚餐']] },
  { name: '兰州牛肉面', kinds: ['dine', 'delivery'], cuisine: '面食', area: '园区东门', distance: '步行 5 分钟', price: 18, platform: '到店', tags: ['汤', '快', '便宜', '热乎'],
    reviews: [[7, 'must', ['牛肉面', '加蛋'], '下雨天来一碗', '一个人'], [2, 'ok', ['炒面片'], '汤比面好', '工作午餐']] },
]

export function seedIfEmpty() {
  if (process.env.SEED_DEMO === '0' || get('select id from places limit 1')) return
  const DAY = 86_400_000
  const t0 = Date.now()
  let k = 0
  const jitter = () => t0 - ((k++ * 37) % 20) * DAY - ((k * 7919) % 600) * 60_000
  tx(() => {
    people.forEach(([name, dept], i) => run('insert or ignore into users(id, name, dept, created_at) values (?,?,?,?)', `demo:${i}`, name, dept, t0 - 30 * DAY))
    for (const p of places) {
      const pid = Number(run(
        'insert into places(name, kinds, cuisine, area, distance, price, platform, tags, group_max, note, cover, created_by, created_at) values (?,?,?,?,?,?,?,?,?,?,?,?,?)',
        p.name, JSON.stringify(p.kinds), p.cuisine, p.area, p.distance, p.price, p.platform, JSON.stringify(p.tags), p.groupMax ?? null, p.note ?? null, `/seed-covers/${places.indexOf(p) + 1}.webp`, `demo:${p.reviews[0][0]}`, t0 - 25 * DAY,
      ).lastInsertRowid)
      for (const [u, verdict, dishes, content, scene] of p.reviews)
        run('insert into reviews(place_id, user_id, verdict, dishes, price, scene, content, created_at) values (?,?,?,?,?,?,?,?)',
          pid, `demo:${u}`, verdict, JSON.stringify(dishes), p.price, scene, content, jitter())
      const extra = p.reviews.filter((r) => r[1] !== 'avoid').length * 2
      for (let i = 0; i < extra; i++) run('insert into visits(place_id, user_id, created_at) values (?,?,?)', pid, `demo:${(pid + i * 3) % people.length}`, jitter())
    }
    const eid = Number(run('insert into events(title, owner_id, date, headcount, budget, notes, created_at) values (?,?,?,?,?,?,?)',
      '设计组年终饭', 'demo:1', '下周五晚上', 12, 120, '有两个同事不吃辣', t0 - DAY).lastInsertRowid)
    for (const [name, by, reason] of [['山野火锅', 'demo:1', '包间够大，有菌汤锅'], ['烧鸟居酒屋', 'demo:6', '氛围好，适合聊天']] as const) {
      const pid = get<{ id: number }>('select id from places where name = ?', name)!.id
      run('insert into event_candidates(event_id, place_id, added_by, reason, created_at) values (?,?,?,?,?)', eid, pid, by, reason, t0 - DAY)
      for (const u of name === '山野火锅' ? [1, 3, 5] : [6, 8]) run('insert into event_votes(event_id, place_id, user_id) values (?,?,?)', eid, pid, `demo:${u}`)
    }
  })
  console.log('已写入演示数据（SEED_DEMO=0 可关闭）')
}
