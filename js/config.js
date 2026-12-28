// ============================================================
//  ポリゴンカート 設定ファイル
//  遊び心地の調整は、まずここの数値を変えてください。
//  単位: 距離=m、時間=秒、速度=m/s、角度=ラジアン(yawDegだけ度)
// ============================================================

export const CONFIG = {
  // ---------- レース ----------
  race: {
    laps: 3,
    checkpoints: 16,        // 1周を何分割してチェックするか
    defaultCourse: 'soyokaze',
    defaultCar: 'racing-car',
    defaultClass: '100',
    wrongWayDelay: 0.8,     // 逆走警告が出るまでの時間
    points: [10, 8, 6, 5, 4, 3, 2, 1],
    vsRaces: 4,             // VSレースで、合計ポイントを競うレースの数
    gridFront: 6,           // スタートラインから先頭の車までの距離
    gridGap: 5,             // 1台ごとの間隔
    resultDelay: 4,         // ゴールから順位表が出るまでの時間
  },

  // ---------- コースの動く仕掛け(大きさと速さは gimmicks.js) ----------
  gimmick: {
    slip: 9,                // 動かない物(まん中の柱など)に当たったとき、横へずれる速さ
    toss: 8,                // ぶつかったとき、はじかれる速さの上限
    spin: 1.0, flat: 1.5,   // 回っている時間、つぶれている時間(秒)
  },

  // ---------- オンライン対戦 ----------
  net: {
    max: 8,
    hostEvery: 48, playerEvery: 32,   // 状態を送る間隔(ミリ秒)。ホストから全員へ、各自からホストへ
    predict: 0.35,          // 届いた状態から、最大で何秒先まで位置を予想するか
    smooth: 12, snap: 9,    // 予想のずれを直す速さと、一気に直すずれの大きさ(メートル)
    intro: 7.8,             // 全員の準備ができてから、カウントダウンが始まるまで
    loadWait: 45,           // 読み込みが遅い人を待つ最大の時間
    wait: 45, endDelay: 3.5, nextWait: 30, // 最初の人のゴールから打ち切りまで、全員のゴールから結果まで、グランプリで自動で次へ進むまで
  },

  // ---------- スタート ----------
  start: {
    wait: 1.2,              // 「3」が出るまでの時間
    beat: 1,                // カウントの間隔
    perfect: 0.45,          // 「2」が出てからこの時間以内に押すと大きな加速
    good: 1.6,              // この時間以内なら小さな加速
    bigBoost: 1.3,
    smallBoost: 0.5,
    spinTime: 1.3,          // 早すぎたときに動けない時間
  },

  // ---------- CPU ----------
  cpu: {
    count: 7,
    catchUp: 0.05,          // 後ろに離れたCPUが速くなる最大の割合
    waitUp: 0.06,           // 前に離れたCPUが遅くなる最大の割合
    freeGap: 25,            // この距離までは補正しない
    fullGap: 130,           // さらにこの距離で補正が最大になる
    // speed: [一番遅いCPU, 一番速いCPU] の最高速の倍率
    // drift / rocket / trick / panel: 使う確率。wobble: ふらつき
    levels: {
      50:  { speed: [0.86, 0.95], drift: 0.35, rocket: 0.2, trick: 0.3, panel: 0.5, wobble: 1.4, dodge: 0.75 },
      100: { speed: [0.89, 0.98], drift: 0.65, rocket: 0.45, trick: 0.6, panel: 0.75, wobble: 1, dodge: 0.88 },
      150: { speed: [0.92, 1.0], drift: 0.95, rocket: 0.75, trick: 0.9, panel: 1, wobble: 0.6, dodge: 0.96 },
    },
  },

  // ---------- 車どうし ----------
  collision: {
    bounce: 0.3,
    kick: 1.5,              // 触れたときに最低限はじく速さ
    weightStep: 0.22,       // 重さ1段あたりの差
    toss: 9,                // 無敵の車に当たった車が、横へはじき出される速さ
  },
  slipstream: {
    near: 0.4, far: 11,     // 前の車との車間
    width: 1.3,             // 左右のずれ
    time: 1.3,              // 後ろにつく時間
    boost: 0.8,
  },

  // ---------- コース ----------
  course: {
    widthScale: 1.65,       // 全コースの道幅の倍率(ジャンプ台とダッシュ板の幅・位置も一緒に広がる)
  },

  // ---------- 排気量 ----------
  classes: {
    50:  { speed: 24 },
    100: { speed: 28 },
    150: { speed: 32 },
  },

  // ---------- 走り ----------
  physics: {
    step: 1 / 60,           // 物理計算の刻み
    gravity: 30,

    accelRate: 1.0,         // 最高速への近づきやすさ(大きいほど加速が良い)
    accelMin: 2.5,          // 最高速付近でも最低これだけは加速する
    coastDrag: 0.7,         // アクセルを離したときの減速
    overspeedDrag: 1.6,     // 最高速を超えているときの減速
    brake: 38,
    reverseSpeed: 15,
    reverseAccel: 26,

    steerResponse: 6,       // ハンドルの反応の速さ
    turnRate: 0.98,         // 通常走行の曲がる速さ
    turnFullSpeed: 7,       // この速度以上でハンドルが完全に効く
    turnHighSpeedLoss: 0.18,// 最高速付近でハンドルが重くなる割合
    grip: 9,                // 横滑りの止まりやすさ
    cornerKeep: 0.75,       // 曲がったとき速度を保つ割合(1で減速なし)

    airTurn: 0.45,          // 空中でのハンドルの効き
    airGrip: 0.8,

    offroadSpeed: 0.5,      // 草地・砂での最高速の倍率
    offroadDrag: 2.4,

    wallBounce: 0.35,
    wallFriction: 0.35,
    wallAlign: 0.6,         // 壁に当たったとき、車が壁沿いを向く割合

    pivotRate: 3.0,         // アクセルとブレーキを両方押して止まったとき、その場で回る速さ(1秒の角度)
    pivotSpeed: 4,          // その場回転が効き始める速さ(m/s)

    snapDown: 0.22,         // 下り坂で地面に吸い付く距離
  },

  // ---------- ジャンプ・ドリフト ----------
  drift: {
    hopSpeed: 5.0,          // 小ジャンプの初速
    minSpeed: 11,           // これより遅いとドリフトできない
    roughTime: 0.1,         // オフロードにこの時間入ると、ドリフトが途切れる
    startSteer: 0.3,        // ドリフト開始に必要なハンドル量
    startWindow: 1.2,       // ジャンプを押し続けている間、着地後にハンドルを入れても間に合う時間
    landWindow: 0.35,       // 着地からこの時間以内にジャンプを押すと、跳ねずにそのままドリフトに入る
    landSteerWait: 0.15,    // そのとき、ハンドルが後から入るのを待つ時間。入らなければ小ジャンプになる
    turnMin: -0.05,         // 外側へハンドルを切ったときの曲がり
    turnMax: 0.66,          // 内側へハンドルを切ったときの曲がり
    grip: 6,                // 小さいほど外へ膨らむ
    speedKeep: 0.985,       // ドリフト中の最高速の倍率
    bodyAngle: 0.24,        // 車体の見た目の角度
    chargeInner: 1.0,       // 内側に切っているときのため速度
    chargeOuter: 0.7,       // 外側に切っているときのため速度
    level1: 0.95,           // 青い火花になるまで
    level2: 1.95,           // オレンジの火花になるまで
    boost1: 0.7,            // 青で離したときの加速時間
    boost2: 1.4,            // オレンジで離したときの加速時間
  },

  // ---------- 加速 ----------
  boost: {
    speedMul: 1.32,         // 加速中の最高速の倍率
    accel: 55,
    dashPanelTime: 1.0,     // ダッシュ板
    trickTime: 0.8,         // ジャンプアクションの着地加速
    trickBefore: 0.35,      // ジャンプ台で早めに押しても受け付ける時間
    trickAfter: 0.3,        // 飛び出した後に押しても受け付ける時間
    bumpSpeed: 9, bumpJump: 6.4,   // 火の穴の岩で跳ねるのに必要な速さと、跳ねる強さ
    trickSpeed: 0.1,        // 最高速のこの割合より遅いと、アクションは出ない
  },

  // ---------- アイテムとコイン ----------
  items: {
    boxSize: 2.2,           // 箱の大きさ(m)
    boxCount: 6,            // 1列の数。道が狭ければ減る
    boxReach: 1.7,          // 箱の中心からこの距離まで近づくと取れる
    boxGap: 4.0,            // 箱どうしの間隔。間を通ると両方に触れる広さ
    boxWait: 0.6,             // 取られた箱が復活するまでの時間
    roulette: 2.2,          // 何が出るか決まるまでの時間
    rouletteSkip: 1, rouletteStop: 0.2,   // 回り始めてからこの時間がたてば、アイテムボタンで止められる。押してから止まるまでの時間
    maxCoins: 10,
    coinSpeed: 0.007,       // コイン1枚で上がる最高速の割合
    coinLoss: 3,            // 攻撃を受けたり落ちたりしたときに失う枚数
    coinWait: 9,

    spinDrag: 2.0,          // スピン中に滑りながら減速する強さ
    blastJump: 11,          // 爆発で飛び上がる速さ
    spinTime: 1.1,          // スピンして動けない時間
    blastTime: 1.6,         // 爆発で飛ばされたとき
    guardTime: 0.8,         // 立ち直った後、続けて攻撃を受けない時間

    mushroomTime: 1.35,
    starTime: 7.5, starSpeed: 1.14,
    flatTime: 1.4,          // 小さいときに踏まれて、ペタンコになっている時間
    miniTime: 6, miniSpeed: 0.72, miniScale: 0.5,
    miniDelay: 25,          // 一度使われてから、次に出るようになるまでの時間
    inkTime: 6,
    bulletTime: 4.5, bulletSpeed: 1.65,   // ロケットに変身して自動で走る時間と速さ

    greenSpeed: 68, shellBounces: 3,     // ミドリこうらは、この回数だけ壁に当たると壊れる(アカは1回)
    redSpeed: 62, redTurn: 4.7,
    blueSpeed: 85, blueTurn: 6.75, blueRadius: 5,
    blueRise: 0.4, blueWait: 0.55, blueHeight: 2.3,       // 1位の真上に着くまでの時間、頭の上を飛ぶ時間、高さ
    blueLift: 0.62, blueDip: 0.8, blueLiftHeight: 1.9, blueDrop: 0.3,   // 落ちる前に、沈んでためてから跳び上がる時間、沈む深さ、上がる高さ、落ちるのにかかる時間
    blueDodge: 0.06,        // 落ち始めのこの秒数前から当たるまでの間にキノコを使うと、よけられる
    orbitSpeed: 4.2,        // トリプルのこうら・バナナが車の周りを回る速さ(1秒の角度)
    squidTime: 1.05,        // イカが現れてからスミを吐くまで
    throwSpeed: 34.5, throwRise: 33.2,   // バナナとバクダンを前へ投げる勢いと、上へ投げる勢い
    throwGravity: 75, throwFall: 1.3,      // 投げた物にかかる重力と、落ちるときに強める倍率。車より重くして、すばやく落とす
    bombFuse: 2.7, bombRadius: 7.5, blastStay: 0.65,   // blastStay = 爆風が残り、入った車を巻き込む時間
    shotLife: 12, bananaLife: 60,
    looseLife: 8,           // サンダーで落ちた物が、ポンと消えるまでの時間

    // 出やすさ。左が1位、右が8位
    odds: {
      banana:    [42, 26, 12, 6, 2, 0, 0, 0],
      banana3:   [6, 8, 6, 3, 0, 0, 0, 0],
      green:     [34, 24, 14, 8, 4, 0, 0, 0],
      green3:    [0, 6, 9, 8, 5, 2, 0, 0],
      mushroom:  [12, 18, 20, 18, 12, 6, 2, 0],
      red:       [0, 16, 20, 18, 12, 6, 2, 0],
      red3:      [0, 0, 5, 10, 13, 12, 7, 2],
      bomb:      [0, 5, 7, 8, 8, 6, 3, 0],
      ink:       [0, 5, 6, 6, 6, 5, 3, 0],
      mushroom3: [0, 0, 5, 12, 19, 24, 24, 18],
      blue:      [0, 0, 0, 4, 7, 9, 9, 6],
      star:      [0, 0, 0, 2, 9, 16, 22, 24],
      thunder:   [0, 0, 0, 0, 2, 6, 11, 16],
      bullet:    [0, 0, 0, 0, 0, 5, 16, 28],
    },
  },

  // ---------- 救助 ----------
  rescue: {
    fallDepth: 7,           // 地面からこれだけ落ちたら救助
    closeTime: 0.8,         // 画面が閉じるまでの時間(先に0.3秒、落ちるところを見せる)
    dropTime: 1.05,         // 吊り下げて下ろす時間
    dropHeight: 5,
    dashBefore: 0.3, dashAfter: 0.15, dashTime: 0.9,   // 着地の前後のこの時間にアクセルを押すと、この時間だけ加速
    backDistance: 4,        // 安全地点からどれだけ手前に戻すか
  },

  // ---------- カメラ ----------
  camera: {
    distance: 5.0,
    height: 2.35,           // ↑この2つは小さめの車(全長2.7m・高さ1.3m)のとき。大きい車では自動で引く
    lookAhead: 4.5,
    lookHeight: 1.15,
    yawFollow: 5.5,         // 小さいほど遅れて追従
    heightFollow: 9,
    fov: 66,
    fovSpeed: 6,            // 最高速で足される画角
    fovBoost: 15,           // 加速中に足される画角
    fovResponse: 5,
    boostPullBack: 0.9,     // 加速中にカメラが置いていかれる距離
    far: 900,
  },

  // ---------- 描画 ----------
  graphics: {
    maxPixelRatio: 2,
    minPixelRatio: 0.75,
    targetFps: 57,          // これを下回り続けると解像度を下げる
    lowerFps: 50,
    particles: 600,
    sparks: 1200,
    skidMarks: 500,
    antialias: true,
  },

  // ---------- 操作 ----------
  input: {
    touchAutoAccel: true,   // スマホは自動でアクセル
    touchSteerRange: 62,    // 何px動かすとハンドルいっぱいか
    gamepadDeadzone: 0.16,
  },

  // ---------- 車 ----------
  // yawDeg: 向きの補正(度)。車の正面が画面の矢印と合うようにする
  // scale : 大きさの補正。モデルは実寸(1=1m)で作られているので、ふつうは1のまま
  // y     : 高さの補正(m)
  // lean  : 曲がるときの傾き。プラスは内側(バイク)、マイナスは外側(車)
  // color : ミニマップの色
  // stats : 1〜5。最高速 / 加速 / 重さ / 曲がりやすさ / オフロード
  // nozzles: 炎の噴き出し口 [左右, 高さ, 前後](m)。省くと車体の大きさから自動で決める
  // swim(泳ぐ人の水面)、hover(浮く高さ)、forwardLean(前傾)は一部の乗り物だけ
  modelScale: 1,            // 全車の大きさの倍率。1で実寸
  maxSteerAngle: 0.45,      // 前輪の見た目の切れ角
  modelDir: 'models/',
  cars: [
    { id: 'racing-car', name: 'フォーミュラ', color: 0x2f6bff, file: 'racing-car-hd.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.05, stats: { speed: 5, accel: 2, weight: 4, handling: 3, offroad: 1 } },
    { id: 'retro-car', name: 'レトロカー', color: 0xff3b3b, file: 'retro-car.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.06, stats: { speed: 3, accel: 3, weight: 3, handling: 3, offroad: 3 } },
    { id: 'offroad-car', name: 'オフローダー', color: 0xffb800, file: 'offroad-car.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.08, stats: { speed: 4, accel: 1, weight: 5, handling: 2, offroad: 5 } },
    { id: 'motorbike', name: 'モーターバイク', color: 0x23c4a0, file: 'motorbike.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.38, stats: { speed: 4, accel: 3, weight: 3, handling: 4, offroad: 1 } },
    { id: 'scooter', name: 'スクーター', color: 0xff6fb5, file: 'scooter.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.32, stats: { speed: 2, accel: 4, weight: 2, handling: 4, offroad: 3 } },
    { id: 'e-kickboard', name: 'キックボード', color: 0x3fae49, file: 'e-kickboard.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.3, stats: { speed: 2, accel: 5, weight: 1, handling: 5, offroad: 1 } },
    { id: 'balance-scooter', name: 'バランサー', color: 0xff8a1f, file: 'balance-scooter.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.14, stats: { speed: 1, accel: 5, weight: 2, handling: 5, offroad: 2 }, forwardLean: 0.16 },
    { id: 'skateboard', name: 'スケートボード', color: 0x8e5bff, file: 'skateboard.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.26, stats: { speed: 3, accel: 4, weight: 1, handling: 4, offroad: 2 } },
    { id: 'police-car', name: 'パトカー', color: 0xffffff, file: 'police-car.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.06, stats: { speed: 5, accel: 3, weight: 3, handling: 3, offroad: 1 } },
    { id: 'ambulance', name: '救急車', color: 0xf2f4f8, file: 'ambulance.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.07, stats: { speed: 3, accel: 2, weight: 5, handling: 2, offroad: 3 } },
    { id: 'fire-truck', name: '消防車', color: 0xd81f26, file: 'fire-truck.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.05, stats: { speed: 4, accel: 1, weight: 5, handling: 1, offroad: 4 } },
    { id: 'flying-cloud', name: '筋斗雲', color: 0xffd34d, file: 'flying-cloud.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.22, stats: { speed: 3, accel: 4, weight: 1, handling: 4, offroad: 4 }, hover: 0.3 },
    { id: 'big-truck', name: 'トラック', color: 0x9fb4c8, file: 'big-truck.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.05, stats: { speed: 5, accel: 1, weight: 5, handling: 1, offroad: 3 } },
    { id: 'robot', name: 'ロボ', color: 0x35c79c, file: 'robot.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.05, stats: { speed: 3, accel: 2, weight: 5, handling: 3, offroad: 4 } },
    { id: 'cruiser-bike', name: 'クルーザー', color: 0x5a35c8, file: 'cruiser-bike.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.34, stats: { speed: 4, accel: 2, weight: 4, handling: 3, offroad: 2 } },
    { id: 'delivery-bicycle', name: '配達員', color: 0x20242e, file: 'delivery-bicycle-3-fast-white.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.32, stats: { speed: 2, accel: 5, weight: 1, handling: 4, offroad: 2 } },
    { id: 'tricycle', name: '三輪車', color: 0xe8452e, file: 'tricycle.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.05, stats: { speed: 1, accel: 5, weight: 2, handling: 5, offroad: 3 } },
    { id: 'baby-car', name: 'ベビーカー', color: 0xffd21f, file: 'baby-car.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.05, stats: { speed: 1, accel: 5, weight: 1, handling: 5, offroad: 4 } },
    { id: 'ball-rider', name: '玉のり', color: 0xff7a59, file: 'ball-rider.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.2, stats: { speed: 2, accel: 3, weight: 2, handling: 5, offroad: 4 } },
    { id: 'magic-carpet', name: 'まほうのじゅうたん', color: 0x7a3fd1, file: 'magic-carpet.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.24, stats: { speed: 3, accel: 3, weight: 1, handling: 4, offroad: 5 }, hover: 0.35 },
    { id: 'runner', name: 'ランナー', color: 0xff5a36, file: 'runner.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.12, stats: { speed: 3, accel: 5, weight: 1, handling: 5, offroad: 2 } },
    { id: 'swimmer', name: 'スイマー', color: 0x2aa7e8, file: 'swimmer.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.1, stats: { speed: 3, accel: 3, weight: 2, handling: 4, offroad: 4 }, swim: true },
    { id: 'first-grader', name: '一年生', color: 0xe23b3b, file: 'first-grader.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.12, stats: { speed: 1, accel: 5, weight: 1, handling: 5, offroad: 3 } },
    { id: 'vacuum', name: '掃除機', color: 0x6d7f99, file: 'vacuum.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.08, stats: { speed: 2, accel: 4, weight: 2, handling: 4, offroad: 3 } },
    { id: 'shopping-cart', name: 'カート', color: 0xd9443c, file: 'shopping-cart.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.08, stats: { speed: 3, accel: 4, weight: 2, handling: 3, offroad: 1 } },
    { id: 'stilts', name: '竹馬', color: 0x7fb24a, file: 'stilts.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.1, stats: { speed: 2, accel: 3, weight: 1, handling: 4, offroad: 5 } },
    { id: 'angel', name: '天使', color: 0xfff0b8, file: 'angel.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.2, stats: { speed: 3, accel: 4, weight: 1, handling: 4, offroad: 4 } },
    { id: 'jockey', name: 'ジョッキー', color: 0x8a4f2a, file: 'jockey.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.1, stats: { speed: 4, accel: 3, weight: 3, handling: 3, offroad: 4 } },
    { id: 'carriage', name: '馬車', color: 0xc9a24a, file: 'carriage.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.04, stats: { speed: 4, accel: 1, weight: 5, handling: 2, offroad: 4 } },
    { id: 'rickshaw', name: '人力車', color: 0xa8202c, file: 'rickshaw.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.05, stats: { speed: 2, accel: 4, weight: 3, handling: 4, offroad: 2 } },
    { id: 'dragon-rider', name: 'ドラゴン', color: 0xc8282e, file: 'dragon-rider.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.18, stats: { speed: 5, accel: 2, weight: 4, handling: 2, offroad: 4 } },
    { id: 'steam-loco', name: '機関車', color: 0x2b3038, file: 'steam-loco.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.04, stats: { speed: 5, accel: 1, weight: 5, handling: 1, offroad: 2 } },
    { id: 'jet-plane', name: 'ジェット機', color: 0xd5dde8, file: 'jet-plane.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.24, stats: { speed: 5, accel: 2, weight: 3, handling: 3, offroad: 1 } },
    { id: 'ufo', name: 'UFO', color: 0x9fe3d0, file: 'ufo.glb', yawDeg: 0, scale: 1, y: 0, lean: 0.2, stats: { speed: 3, accel: 4, weight: 2, handling: 5, offroad: 4 } },
    { id: 'ramen-car', name: 'ラーメンカー', color: 0xd8452e, file: 'ramen-car.glb', yawDeg: 0, scale: 1, y: 0, lean: -0.06, stats: { speed: 3, accel: 3, weight: 4, handling: 3, offroad: 3 } },
  ],
  // 性能1〜5がどれだけ走りに効くか(3が基準、1段あたりの増減)
  statEffect: { speed: 0.018, accel: 0.12, handling: 0.045, offroad: 0.07 },
};
