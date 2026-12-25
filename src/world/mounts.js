/* 세계 모듈이 만든 자료를 화면에 설치하는 함수들. 모듈은 ctx.mount(이름, 자료)로 부른다.
   모듈의 build 는 별도 스레드에서 돌 수 있으므로 renderer·scene·재질 객체·updates·cullers 는 여기서만 쓴다. */
import { mountWhite } from './water_kit.js';
import { stubble } from './farmland_parts.js';
import { mountStones } from './station.js';
import { mountHill } from './station_bridge.js';
import { mountFloor } from './village.js';
import { mountPaving } from './town_edge.js';
import { mountForest } from './forest.js';
export const MOUNTS = { white: mountWhite, stubble, station_stones: mountStones, station_hill: mountHill, village_floor: mountFloor, town_paving: mountPaving, forest: mountForest };
