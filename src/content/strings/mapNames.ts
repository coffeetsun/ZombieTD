import type { KindHint } from '../overtureKinds.ts';
import type { Sort } from '../sorts.ts';

/** What a name gives away, in the languages that maps of cities are written in most. The first that fits is taken. */
export const NAMES: readonly (readonly [RegExp, KindHint, Sort?])[] = [
  [/\b(substation|switch ?room|pump(ing)? (house|station)|transformer|generator)\b|変電所|变电/i, 'misc', 'plant'],
  [/\b(hotel|hostel|inn|motel|resort)\b|ホテル|旅館|酒店|宾馆|호텔/i, 'hotel'],
  [/\b(hospital|medical cent(re|er)|polyclinic|clinic)\b|病院|医院|병원/i, 'hospital'],
  [/\b(fire station|police)\b|消防|警察|派出所/i, 'police_fire'],
  [/\b(school|college|university|institute|academy|polytechnic|kindergarten|faculty|campus)\b|学校|大学|学院|幼稚園|幼儿园|학교/i, 'school'],
  [/\b(church|chapel|cathedral|parish)\b|教会|教堂/i, 'public', 'church'],
  [/\b(mosque|masjid|surau)\b|清真寺/i, 'public', 'mosque'],
  [/\b(temple|wat|vihara|mandir)\b|寺$|庙$/i, 'public', 'temple'],
  [/神社|神宮|大社/, 'public', 'shrine'],
  [/\b(synagogue)\b/i, 'public', 'synagogue'],
  [/\b(library|bibliothek|biblioth[eè]que)\b|図書館|图书馆/i, 'public', 'library'],
  [/\b(museum|gallery)\b|博物館|博物馆|美術館|美术馆/i, 'public', 'museum'],
  [/\b(theatre|theater|cinema|concert hall)\b|劇場|剧院/i, 'public', 'theatre'],
  [/\bpavilion\b/i, 'public', 'hall'],
  [/\b(community (club|cent(re|er))|town hall|city hall)\b|市役所|区役所|公民館/i, 'public', 'civic'],
  [/\b(sports? (hall|complex|cent(re|er))|stadium|gymnasium|arena|swimming complex)\b|体育館|体育馆/i, 'public', 'sports'],
  [/\b(car ?park|parking)\b|駐車場|停车/i, 'parking'],
  [/\b(shopping (mall|cent(re|er))|mall)\b|百貨店|商场/i, 'mall'],
  [/\b(supermarket|hypermarket)\b|スーパー|超市/i, 'supermarket'],
  [/\b(warehouse|factory|depot|workshop|industrial)\b|工場|倉庫|工厂|仓库/i, 'industrial'],
  [/パチンコ|商店|書店|\b(shop|store|market)\b/i, 'shop'],
  [/\b(apartments?|residences?|condominium|mansions?|flats)\b|マンション|アパート|公寓|아파트/i, 'home'],
  [/ビル(ヂング|ディング)?$|庁舎|大厦|大楼|\b(office|tower|building)\b/i, 'office'],
];

/** What stands high and has nobody in it: the last word of its name, for a memorial hall is a hall. */
export const MONUMENTS = /\b(lighthouse|obelisk|cenotaph|monument|memorial|chimney|ferris wheel|flyer|big wheel|aerial|mast)(\s+(\d+|[a-z]))?$|^(the )?(monument|memorial|obelisk) (to|of|for)\b|(灯台|記念碑|纪念碑|煙突)$/i;
