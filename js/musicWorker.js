// 曲の波形づくりを、画面とは別の場所(Web Worker)で行う。
import { bake } from './music.js';

onmessage = async ({ data: { id, name, options } }) => {
  const song = await bake(name, options);
  postMessage({ id, song }, [song.data.buffer]);
};
