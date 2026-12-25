// 曲ファイル(audio/)の一覧。tools/make_song.py と make_jingles.py が書き込む。
// start〜end 秒を繰り返し、最終ラップは hot 秒から鳴らす。once は1回だけの短い曲で、length 秒で次の曲へつなぐ。
export const RECORDED = {
  "aurora": {"start": 65.3455, "end": 154.2344, "hot": 61.8},
  "castle": {"start": 63.15, "end": 141.15, "hot": 118.48},
  "coaster": {"start": 66.2329, "end": 148.5186, "hot": 96.38},
  "corridor": {"start": 34.3325, "end": 145.4063, "hot": 66.06},
  "dawn": {"start": 65.7381, "end": 127.1438, "hot": 106.78},
  "desert": {"start": 75.004, "end": 143.3506, "hot": 69.45},
  "final": {"once": true, "length": 2.045},
  "harbour": {"start": 29.3157, "end": 108.0241, "hot": 81.1},
  "highland": {"start": 55.8123, "end": 129.6585, "hot": 49.75},
  "highway": {"start": 66.9197, "end": 114.9197, "hot": 67.31},
  "intro": {"once": true, "length": 5.143},
  "lose": {"once": true, "length": 7.2},
  "meadow": {"start": 67.7499, "end": 138.1516, "hot": 117.56},
  "menu": {"start": 64.3825, "end": 136.3825, "hot": 97.81},
  "neon": {"start": 24.3103, "end": 114.3173, "hot": 60.43},
  "park": {"start": 70.9257, "end": 115.3701, "hot": 37.18},
  "result": {"start": 74.5888, "end": 137.9858, "hot": 117.15},
  "ruins": {"start": 41.6123, "end": 104.3815, "hot": 65.23},
  "sky": {"start": 53.0, "end": 125.0, "hot": 96.13},
  "snow": {"start": 73.2436, "end": 143.2436, "hot": 26.21},
  "star": {"start": 0.25, "end": 25.8504, "hot": 0.25},
  "title": {"start": 19.3504, "end": 134.5504, "hot": 115.57},
  "volcano": {"start": 51.9029, "end": 109.5029, "hot": 85.5},
  "win": {"once": true, "length": 5.0}
};
