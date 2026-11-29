// =========================================================
// seed.js
// Seeds the yunnan_trip database with the SG–Yunnan itinerary.
// Run after schema.sql:
//    node seed.js
// =========================================================

import 'dotenv/config';
import mysql from 'mysql2/promise';

const config = {
  host:     process.env.DB_HOST  || '127.0.0.1',
  port:     Number(process.env.DB_PORT || 3306),
  user:     process.env.DB_USER  || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME  || 'yunnan_trip',
  multipleStatements: false,
  timezone: 'Z',
};

const asDate = (s) => new Date(s + 'T00:00:00Z');
const asDateTime = (s) => new Date(s.replace(' ', 'T') + ':00Z');

async function main() {
  const conn = await mysql.createConnection(config);
  try {
    // ---- clean slate -------------------------------------
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const t of ['links','activities','itinerary_days','accommodations',
                     'transport_legs','trips','places','cities']) {
      await conn.query(`TRUNCATE TABLE \`${t}\``);
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');

    // ---- cities ------------------------------------------
    const cityNames = ['Singapore','Kunming','Dali','Lijiang'];
    const cityId = {};
    for (const name of cityNames) {
      const [r] = await conn.execute(
        'INSERT INTO cities (name, country) VALUES (?, ?)',
        [name, 'China']
      );
      cityId[name] = r.insertId;
    }

    // ---- places ------------------------------------------
    // [key, city, name, name_cn, category, address, notes]
    const places = [
      ['SIN_T3',      'Singapore','Changi Airport T3',           null,           'airport'],
      ['KMG_AIRPORT', 'Kunming',  'Kunming Changshui Airport',   null,           'airport'],
      ['KMG_STATION', 'Kunming',  'Kunming Railway Station',     null,           'station'],
      ['KMG_HOTEL',   'Kunming',  'Kunming hotel (TBD)',         null,           'hotel'],
      ['DALI_STATION','Dali',     'Dali Railway Station',        null,           'station'],
      ['DALI_ANCIENT','Dali',     'Dali Ancient City',           null,           'attraction'],
      ['YUANLU',      'Dali',     'Yuanlu · Shanqin | EXCLUSIVE Hidden Sky Garden Hotel',
                                                                 '大理古城人民路', 'hotel'],
      ['SANTORINI',   'Dali',     'Santorini Cloud National Tide Sea View Resort',
                                                                 '洱海',         'hotel'],
      ['XIZHOU',      'Dali',     'Xizhou Ancient Town',         '喜洲古镇',     'village'],
      ['SHUANGLANG',  'Dali',     'Shuanglang Ancient Town',     '双廊古镇',     'village'],
      ['WENBI',       'Dali',     'Wenbi Village',               '文笔村',       'village'],
      ['YUMI',        'Dali',     'Yumi Duoduo',                 '鱼米多多',     'restaurant'],
      ['JUSHANFU',    'Dali',     'Ju Shan Fu Mei Xian Hua Yuan','菊膳府梅仙画院','restaurant'],
      ['YINMI',       'Dali',     'Yin Mi Mixian',               '银米米线',     'restaurant'],
      ['SCEND',       'Dali',     'Scend Café',                  '扶光里',       'cafe'],
      ['ACACIA',      'Dali',     'Acacia Cafe',                 null,           'cafe'],
      ['SUNSET',      'Dali',     'Sunset Shanhai Coffee',       '日落山海咖啡', 'cafe'],
      ['MISSLAN',     'Dali',     'Miss Lan Garden Restaurant',  '兰小姐花园餐厅','restaurant'],
      ['NANSHANBEI',  'Dali',     'Baisha Valley · Nanshanbei Photo',
                                                                 '白沙谷镇-南山北摄影','attraction'],
      ['LIJIANG_OLD', 'Lijiang',  'Lijiang Ancient Town',        '丽江古镇',     'attraction'],
      ['TINGHUATANG', 'Lijiang',  'Ting Hua Tang Garden Inn (Lijiang Dieyu)',
                                                                 null,           'hotel'],
      ['GRANDJOLI',   'Lijiang',  'Grand Joli Demeure · Du Bo Lin | Er·Schr Schrödinger Art Hotel',
                                                                 null,           'hotel'],
      ['JADE_DRAGON', 'Lijiang',  'Jade Dragon Snow Mountain',   '玉龙雪山',     'attraction'],
      ['BLUE_MOON',   'Lijiang',  'Blue Moon Valley',            '蓝月谷',       'attraction'],
      ['TINGHUA',     'Lijiang',  'Tinghua Valley, Land of Wilderness',
                                                                 '听花谷',       'attraction'],
      ['TIGER',       'Lijiang',  'Tiger Leaping Gorge',         '虎跳峡',       'attraction'],
      ['SHANHAIYEQU', 'Lijiang',  'Shanhai Yequ Snow Mountain View Resort (Baisha)',
                                                                 null,           'hotel'],
      ['TAOHUAWU',    'Lijiang',  'Taohuawu Mountain homestay',  null,           'hotel'],
    ];
    const placeId = {};
    for (const [key, city, name, nameCn, category] of places) {
      const [r] = await conn.execute(
        'INSERT INTO places (city_id, name, name_cn, category) VALUES (?,?,?,?)',
        [cityId[city], name, nameCn, category]
      );
      placeId[key] = r.insertId;
    }

    // ---- trip --------------------------------------------
    const [tripRes] = await conn.execute(
      `INSERT INTO trips (name, start_date, end_date, travellers, notes)
       VALUES (?,?,?,?,?)`,
      ['SG–Yunnan 2026/27', asDate('2026-12-28'), asDate('2027-01-06'), 2,
       'Depart SIN 28 Dec 02:45; return flight departs 06 Jan 00:55']
    );
    const tripId = tripRes.insertId;

    // ---- transport legs ----------------------------------
    // [date, mode, operator, ref, origin, dest, depart, arrive, seats, status, notes]
    const legs = [
      ['2026-12-28','flight',null,null,'SIN_T3','KMG_AIRPORT',
        '2026-12-28 02:45','2026-12-28 06:45',2,'booked','SIN T3 → KMG'],
      ['2026-12-28','taxi','Didi',null,'KMG_AIRPORT','KMG_STATION',
        '2026-12-28 07:30','2026-12-28 09:00',2,'planned','~1.5 hr to Kunming Railway Stn'],
      ['2026-12-28','train',null,null,'KMG_STATION','DALI_STATION',
        '2026-12-28 11:00','2026-12-28 13:30',2,'planned','Kunming → Dali'],
      ['2026-12-31','train',null,null,'DALI_STATION','DALI_STATION',
        '2026-12-31 09:58', null, 2,'planned','Dali → Lijiang (or charter car, similar timing)'],
      ['2027-01-04','train',null,null,'DALI_STATION','KMG_STATION',
        '2027-01-04 09:00', null, 2,'planned','Lijiang → Kunming'],
      ['2027-01-06','flight',null,null,'KMG_AIRPORT','SIN_T3',
        '2027-01-06 00:55', null, 2,'booked','KMG → SIN'],
    ];
    for (const [d,mode,op,ref,o,de,dep,arr,seats,status,notes] of legs) {
      await conn.execute(
        `INSERT INTO transport_legs
          (trip_id, leg_date, mode, operator, service_ref,
           origin_place_id, dest_place_id, depart_at, arrive_at,
           seats, booking_status, notes)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [tripId, asDate(d), mode, op, ref,
         o  ? placeId[o]  : null,
         de ? placeId[de] : null,
         dep ? asDateTime(dep) : null,
         arr ? asDateTime(arr) : null,
         seats, status, notes]
      );
    }

    // ---- accommodations ----------------------------------
    // [place, checkin, checkout, status, notes]
    const stays = [
      ['YUANLU',      '2026-12-28','2026-12-29','candidate','Option A — Dali Ancient City'],
      ['SANTORINI',   '2026-12-29','2026-12-31','candidate','Santorini Cloud, Haidong/Erhai'],
      ['TINGHUATANG', '2026-12-31','2027-01-03','candidate','Lijiang option A'],
      ['GRANDJOLI',   '2026-12-31','2027-01-03','candidate','Lijiang option B'],
      ['KMG_HOTEL',   '2027-01-04','2027-01-05','planned',  'Kunming, night before flight'],
    ];
    for (const [p, cin, cout, status, notes] of stays) {
      await conn.execute(
        `INSERT INTO accommodations
          (trip_id, place_id, check_in_date, check_out_date, guests, booking_status, notes)
         VALUES (?,?,?,?,?,?,?)`,
        [tripId, placeId[p], asDate(cin), asDate(cout), 2, status, notes]
      );
    }

    // ---- itinerary days ----------------------------------
    // [date, baseCity, title]
    const days = [
      ['2026-12-28','Dali',   'Arrive Dali; check in Yuanlu'],
      ['2026-12-29','Dali',   'Xizhou Ancient Town'],
      ['2026-12-30','Dali',   'Shuanglang + Wenbi Village'],
      ['2026-12-31','Lijiang','Transfer to Lijiang; Lijiang Old Town'],
      ['2027-01-01','Lijiang','Jade Dragon Snow Mountain + Blue Moon Valley'],
      ['2027-01-02','Lijiang','Tinghua Valley / Land of Wilderness'],
      ['2027-01-03','Lijiang','Tiger Leaping Gorge'],
      ['2027-01-04','Kunming','Return to Kunming'],
      ['2027-01-05','Kunming','Kunming; airport by 22:00'],
    ];
    const dayId = {};
    for (const [d, baseCity, title] of days) {
      const [r] = await conn.execute(
        `INSERT INTO itinerary_days (trip_id, day_date, base_city_id, title)
         VALUES (?,?,?,?)`,
        [tripId, asDate(d), cityId[baseCity], title]
      );
      dayId[d] = r.insertId;
    }

    // ---- activities --------------------------------------
    // [date, placeKey, title, kind, start, end]
    const acts = [
      ['2026-12-28','DALI_ANCIENT','Dali Ancient City walk',   'sightseeing','15:00','18:00'],
      ['2026-12-28','YUMI',        'Dinner at Yumi Duoduo',     'food',       '19:00','20:30'],
      ['2026-12-29','XIZHOU',      'Xizhou Ancient Town',       'sightseeing','09:00','15:00'],
      ['2026-12-29','SCEND',       'Scend Café (扶光里)',        'cafe',       null,   null],
      ['2026-12-29','YINMI',       'Yin Mi Mixian',             'food',       null,   null],
      ['2026-12-30','SHUANGLANG',  'Shuanglang Ancient Town',   'sightseeing','09:00','12:00'],
      ['2026-12-30','WENBI',       'Wenbi Village',             'sightseeing','13:00','16:00'],
      ['2026-12-30','SUNSET',      'Sunset Shanhai Coffee',     'cafe',       '17:00','18:30'],
      ['2026-12-30','JUSHANFU',    'Dinner at Ju Shan Fu',      'food',       '19:00','20:30'],
      ['2026-12-30','NANSHANBEI',  'Nanshanbei photo stop',     'photo',      null,   null],
      ['2026-12-31','LIJIANG_OLD', 'Lijiang Ancient Town walk', 'sightseeing','14:00','18:00'],
      ['2027-01-01','JADE_DRAGON', 'Jade Dragon Snow Mountain', 'hike',       '07:00','12:00'],
      ['2027-01-01','BLUE_MOON',   'Blue Moon Valley',          'sightseeing','13:00','16:00'],
      ['2027-01-02','TINGHUA',     'Tinghua Valley',            'sightseeing','09:00','15:00'],
      ['2027-01-03','TIGER',       'Tiger Leaping Gorge',       'hike',       '08:00','17:00'],
      ['2027-01-05','ACACIA',      'Acacia Cafe',               'cafe',       null,   null],
      ['2027-01-05','MISSLAN',     'Miss Lan Garden Restaurant','food',       '18:00','19:30'],
    ];
    for (const [d, p, title, kind, st, en] of acts) {
      await conn.execute(
        `INSERT INTO activities (day_id, place_id, title, kind, start_time, end_time)
         VALUES (?,?,?,?,?,?)`,
        [dayId[d], p ? placeId[p] : null, title, kind, st, en]
      );
    }

    // ---- links -------------------------------------------
    const links = [
      ['place', placeId.YUANLU,      'https://www.trip.com/...yuanlu',     'Yuanlu Trip.com'],
      ['place', placeId.SANTORINI,   'https://www.trip.com/...santorini',  'Santorini Cloud Trip.com'],
      ['place', placeId.TINGHUATANG, 'https://www.trip.com/...tinghuatang','Ting Hua Tang'],
      ['place', placeId.GRANDJOLI,   'https://www.trip.com/...joli',       'Grand Joli Demeure'],
      ['place', placeId.SHANHAIYEQU, 'https://www.trip.com/w/TnpzdaCpCX2','Shanhai Yequ'],
      ['place', placeId.TAOHUAWU,    'https://www.trip.com/w/vE1nv1rdDX2','Taohuawu'],
    ];
    for (const [type, id, url, label] of links) {
      await conn.execute(
        'INSERT INTO links (entity_type, entity_id, url, label) VALUES (?,?,?,?)',
        [type, id, url, label]
      );
    }

    console.log('✅ Seed complete.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});