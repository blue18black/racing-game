// 1つのレース場。コースの見た目、車、効果をまとめて作り、使い終わったら片付ける。
import { Scene } from 'three';
import { THEMES } from './themes.js';
import { Track } from './track.js';
import { buildTrackScene } from './trackMesh.js';
import { loadCar, setFar } from './models.js';
import { Kart } from './kart.js';
import { KartView } from './kartView.js';
import { Particles, Party, SkidMarks, Sparks, SpeedLines } from './effects.js';
import { ItemsView, Shards } from './itemsView.js';
import { GimmicksView } from './gimmicksView.js';
import { itemMaterial } from './itemModels.js';
import { Race } from './race.js';

/** 読み込みゲージで、レース場を組み立てる分の段数 */
export const BUILD = 5;

export class Stage {
  /** cars は車の id の一覧。先頭がプレイヤー。fine なら全部の車にくわしい形を使う。tick は読み込みを1段進める(車1台ごとに1、レース場で BUILD) */
  static async load(def, classId, cars, tick = async () => {}, fine = false) {
    const list = await Promise.all(cars.map((id) => loadCar(id, fine).then((c) => { tick(); return c; })));
    await tick();
    const stage = new Stage(def, classId, cars, list);
    stage.fine = fine;
    await tick(BUILD - 1);
    return stage;
  }

  constructor(def, classId, ids, cars) {
    this.def = def; this.classId = classId; this.ids = ids;
    const theme = THEMES[def.theme], scene = (this.scene = new Scene());
    this.track = new Track(def);
    this.world = buildTrackScene(scene, this.track, theme);
    this.gimmicks = new GimmicksView(scene, this.track, this.world.terrainHeight);
    this.particles = new Particles(scene); this.sparks = new Sparks(scene); this.skids = new SkidMarks(scene); this.shards = new Shards(scene); this.lines = new SpeedLines(scene);
    this.party = new Party(this.particles, this.shards);
    this.itemsView = new ItemsView(scene, this);
    this.karts = cars.map((c) => new Kart(this.track, c.cfg, classId));
    this.karts.forEach((k, i) => k.setSize(cars[i].size.x, cars[i].size.z, Math.max(0.6, cars[i].size.y + cars[i].hover)));
    for (const c of cars) c.root.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    this.views = this.karts.map((k, i) => new KartView(scene, k, cars[i], this, theme));
  }

  same(def, classId, ids, fine) { return this.fine === fine && this.def === def && this.classId === classId && this.ids.join() === ids.join(); }

  start(options) {
    this.race = new Race(this.track, this.karts, this.classId, options);
    this.skids.clear();
    this.party.stop();
    return this.race;
  }

  /** 見た目を1コマ進める。alpha は物理計算の1刻みの間のどこか、boost は集中線の強さ */
  update(dt, alpha, time, step, camera, height, aspect, boost) {
    const p = camera.position;
    this.splashed = false;             // 自分が水に落ちたコマだけ true
    this.karts.forEach((k, i) => {
      const away = Math.hypot(k.x - p.x, k.z - p.z);
      setFar(this.views[i].car, away > (this.views[i].car.far ? 26 : 29));
      this.views[i].update(dt, alpha, time, away < 45, away < 18 ? 1 : 0.4);
      if (!i) this.splashed = k.events.some((e) => e.type === 'splash');
      k.events.length = 0;
    });
    this.party.update(dt, camera, this.karts[0]);
    this.itemsView.update(dt, alpha, time, this.race, this.views, step, camera);
    this.particles.update(dt, camera, height);
    this.sparks.update(dt, camera, aspect);
    this.skids.update(dt);
    this.shards.update(dt);
    this.lines.update(dt, boost, aspect);
    this.world.update(time, camera);
    this.gimmicks.update(this.race.time ? this.race.time - (1 - alpha) * step : time);          // コース紹介の間も動かす
  }

  /** 隠れている物(アイテムやロケットなど)も一度描いて、レース中に描画の準備で止まらないようにする */
  warm(renderer, camera) {
    const hidden = [], counts = [], culled = [];
    this.scene.traverse((o) => {
      if (!o.visible) { hidden.push(o); o.visible = true; }
      if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }             // カメラの外の物も
      if (o.isInstancedMesh && o.count === 0) { counts.push(o); o.count = 1; }
    });
    this.world.setDetail(null);
    renderer.shadowMap.needsUpdate = true;                             // 動かない影は、ここで1回だけ描く
    renderer.render(this.scene, camera);
    this.world.setDetail({ x: 1e5, z: 1e5 });                           // 遠く用の軽い形も
    renderer.render(this.scene, camera);
    this.world.setDetail(camera.position);
    for (const o of culled) o.frustumCulled = true;
    for (const o of hidden) o.visible = false;
    for (const o of counts) o.count = 0;
  }

  dispose() {
    this.world.dispose();
    this.scene.traverse((o) => {
      if (o.isInstancedMesh || o.isLight) o.dispose();
      if (o.isSkinnedMesh) o.skeleton.dispose();
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        if (!m || m === itemMaterial) continue;                        // アイテムの素材は次のレースでも使う
        for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map((u) => u.value)]) if (v?.isTexture && v !== itemMaterial.envMap) v.dispose();
        m.dispose();
      }
    });
    this.scene.clear();
  }
}
