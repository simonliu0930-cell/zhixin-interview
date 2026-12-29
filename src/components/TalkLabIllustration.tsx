import { useState } from 'react';

type Scene = 'listen' | 'question' | 'empathy' | 'book' | 'protect' | 'bridge' | 'study' | 'chat';

/** 根据课程或案例主题选择插图，未识别的标题保留通用场景。 */
function selectScene(title: string, training: boolean): Scene {
  if (training) {
    if (/危机|风险|守护/.test(title)) return 'protect';
    if (/宿舍|冲突|人际/.test(title)) return 'bridge';
    if (/考试|学业|备考/.test(title)) return 'study';
    return 'chat';
  }
  if (/倾听|聆听/.test(title)) return 'listen';
  if (/提问|问句/.test(title)) return 'question';
  if (/共鸣|共情|同理/.test(title)) return 'empathy';
  return 'book';
}

/** 叶片与陶盆，作为人物场景的边缘装饰。 */
function Plant() {
  return (
    <g>
      <path fill="#86BDB7" d="M0 0Q-24-13-19-32Q-1-26 0 0M1-4Q1-32 20-38Q24-18 1-4"/>
      <path fill="#599D9E" d="M0 0Q-11-40 0-49Q12-36 0 0M0 2Q14-18 24-13Q15 2 0 2"/>
      <path fill="#E9A982" d="M-13-4H13L9 16H-9Z"/>
      <path fill="#FFC8A4" d="M-15-5H15V0H-15Z"/>
    </g>
  );
}

/** 坐姿侧面人物，前倾的身形与手势分别表达倾听和讲述。 */
function Speaker({ listening = false }: { listening?: boolean }) {
  return (
    <g>
      <path stroke="#7384A8" strokeWidth="3" d="M12 65L5 105M42 65L51 105"/>
      <path fill="#ACBFEF" d="M-4 25Q3 22 6 32L12 60H47Q55 66 48 70H9Q4 69 3 61L-5 33Q-7 27-4 25"/>
      <path fill="#F4AA8E" d="M61 90L68 100L63 103L55 93M79 93L84 101L79 103L71 95"/>
      <path fill="#273A61" d="M61 100L68 98L80 104V106H61ZM78 101L84 99L96 104V106H78Z"/>
      <path fill="#43567F" d="M23 48L65 53Q72 54 74 62L83 95L73 98L57 67L26 65Z"/>
      <path fill="#293B61" d="M12 50H44L57 57Q62 60 62 67L65 96L55 98L47 71L19 65Q9 62 12 50"/>
      <path fill="#F6B294" d="M23 9L36 14L32 25L20 21Z"/>
      {listening && <path fill="#30446E" d="M19-6Q10-12 7-2C2 9 13 14 4 23Q21 31 28 13Z"/>}
      <path fill="#FFC3A3" d="M19-1Q23-14 36-7L39 2L42 6L39 7Q38 17 30 14L21 9Z"/>
      <path fill="#2A395C" d="M17 10C6-3 17-16 28-14Q34-18 41-10Q45-2 33-4L28-6L26 4Q20 0 22 7L24 12Z"/>
      <circle cx="35" cy="2" r="1.1" fill="#35405E"/>
      <path fill={listening ? '#5B82E6' : '#E99877'} d="M20 15Q32 16 38 26L45 51Q24 57 10 52L12 30Q13 19 20 15"/>
      {listening ? (
        <>
          <path fill="#FFC3A3" d="M50 41L44 15L40 12L41 3L47 9L50 15L58 39Z"/>
          <path fill="#4268CF" d="M20 31Q23 22 30 29L44 43L50 33L59 37Q56 58 44 56Q38 56 20 31"/>
        </>
      ) : (
        <>
          <path fill="#FFC3A3" d="M46 33L65 24L68 18L69 24L78 22Q78 28 69 30L50 41Z"/>
          <path fill="#CE775F" d="M20 30Q20 21 28 24L42 36L55 30L60 40L41 49Q35 49 20 30"/>
        </>
      )}
    </g>
  );
}

/** 摊开的蓝色书本和折页。 */
function Book() {
  return (
    <g>
      <path fill="#4F75E3" d="M-67-22L0-11L67-22V24L0 38L-67 24Z"/>
      <path fill="#B5CAF9" d="M-61-27L0-15L61-27V20L0 33L-61 20Z"/>
      <path fill="white" d="M-56-34Q-24-36 0-19Q24-36 56-34V16Q22 13 0 30Q-22 13-56 16Z"/>
      <path fill="#E5EDFF" d="M0-19Q24-36 56-34V16Q22 13 0 30Z"/>
      <path fill="none" stroke="#A5BDF3" strokeWidth="3" strokeLinecap="round" d="M-45-19Q-27-19-12-11M-45-8Q-27-8-12 0M-45 3Q-32 3-23 7M12-11Q25-18 45-19M12 0Q25-7 45-8"/>
      <path fill="#F1A37C" d="M30-30L40-33V-6L35-10L30-4Z"/>
    </g>
  );
}

/** 对话框以圆点或声波表达交流节奏。 */
function Bubble({ wave = false }: { wave?: boolean }) {
  return (
    <g>
      <path fill={wave ? '#5B82E6' : 'white'} d="M-18-16H18A16 16 0 0 1 18 16H-7L-18 24L-16 16H-18A16 16 0 0 1-18-16"/>
      {wave ? (
        <path stroke="white" strokeWidth="3" strokeLinecap="round" d="M-14-2V2M-7-6V6M0-10V10M7-5V5M14-2V2"/>
      ) : (
        <g fill="#5B82E6"><circle cx="-12" r="3"/><circle r="3"/><circle cx="12" r="3"/></g>
      )}
    </g>
  );
}

/** 使用相同配色与圆润轮廓，分别绘制课程和实战主题。 */
function SceneArt({ scene }: { scene: Scene }) {
  switch (scene) {
    case 'listen':
      return (
        <>
          <g transform="translate(-122 119) scale(.84)"><Plant /></g>
          <g transform="translate(-90 45) scale(.87)"><Speaker /></g>
          <g transform="translate(91 45) scale(-.87 .87)"><Speaker listening /></g>
          <g transform="translate(-12 27) scale(.94)"><Bubble wave /></g>
          <g transform="translate(30 48) scale(-.65 .65)"><Bubble /></g>
          <path fill="#94ABDF" d="M-11 88H11L7 136H-7Z"/>
          <rect x="-23" y="84" width="46" height="6" rx="3" fill="#53699C"/>
          <path fill="#fff" d="M-10 71H3V84H-8Z"/><circle cx="4" cy="76" r="4" fill="none" stroke="white" strokeWidth="2"/>
        </>
      );
    case 'question':
      return (
        <>
          <g transform="translate(101 122) scale(.88)"><Plant /></g>
          <g transform="translate(-102 55) rotate(-12)"><Bubble /></g>
          <path fill="#5B82E6" d="M-20 14H41A32 32 0 0 1 41 78H18L0 95L2 78H-20A32 32 0 0 1-20 14"/>
          <path fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" d="M-1 38C0 22 28 24 23 40C21 48 11 45 11 55"/>
          <circle cx="11" cy="66" r="3.6" fill="white"/>
          <g transform="translate(-84 46) scale(.85)"><Speaker /></g>
          <g transform="translate(48 115) scale(.59)"><Book /></g>
        </>
      );
    case 'empathy':
    case 'protect':
      return (
        <>
          {scene === 'protect' && <path fill="#5B82E6" stroke="white" strokeWidth="5" d="M0 17Q21 33 52 35Q53 100 0 124Q-53 100-52 35Q-21 33 0 17Z"/>}
          <path fill={scene === 'protect' ? '#FFE1CD' : '#ED927B'} d="M0 86C-57 48-12 33 0 54C12 33 57 48 0 86"/>
          <path fill="#FFC4A3" d="M-56 110L-53 68Q-52 61-48 67L-42 89L-26 99L-36 86Q-37 78-30 82L-8 103L-5 124L-29 134ZM56 110L53 68Q52 61 48 67L42 89L26 99L36 86Q37 78 30 82L8 103L5 124L29 134Z"/>
          <path fill="#394E7B" d="M-75 125L-52 100L-19 132L-29 144H-55ZM75 125L52 100L19 132L29 144H55Z"/>
        </>
      );
    case 'bridge':
      return (
        <>
          <path fill="#84B7CA" d="M-70 121Q-52 114-33 121T4 121T41 121T75 121Q0 154-70 121Z"/>
          <path fill="none" stroke="#4F75E3" strokeWidth="9" d="M-69 119Q0 32 69 119"/>
          <path fill="none" stroke="#405984" strokeWidth="2.6" d="M-67 117V64M67 117V64M-67 69Q0 42 67 69M-38 60V87M38 60V87M0 56V73"/>
          <g transform="translate(-33 34) scale(.8)"><Bubble wave /></g>
          <g transform="translate(31 27) scale(-.78 .78)"><Bubble /></g>
          <circle cx="0" cy="32" r="8" fill="#FFBD83"/>
        </>
      );
    case 'study':
      return (
        <>
          <circle cx="34" cy="35" r="18" fill="#FFD4A6"/>
          <g transform="translate(-62 46) scale(.85)"><Speaker listening /></g>
          <g transform="translate(54 80) scale(.55)"><Plant /></g>
          <path stroke="#394F76" strokeWidth="5" d="M-11 93L-17 137M56 93L62 137"/>
          <rect x="-22" y="88" width="93" height="7" rx="3" fill="#5B82E6"/>
          <g transform="translate(15 75) scale(.35)"><Book /></g>
          <path stroke="#72AFAD" strokeWidth="3" fill="none" strokeLinecap="round" d="M-13 39Q-6 34 3 38T17 36M-8 48Q-1 43 9 47T23 45"/>
        </>
      );
    case 'chat':
      return (
        <>
          <g transform="translate(-68 63) scale(.7)"><Speaker /></g>
          <g transform="translate(68 63) scale(-.7 .7)"><Speaker listening /></g>
          <g transform="translate(3 33)"><Bubble wave /></g>
        </>
      );
    case 'book':
      return (
        <>
          <g transform="translate(0 100)"><Book /></g>
          <path fill="#5B82E6" d="M-25 37L62 11L23 61L10 42Z"/>
          <path fill="#364D87" d="M10 42L62 11L17 46L10 61Z"/>
          <path stroke="#829FE6" strokeDasharray="4 5" strokeWidth="2" fill="none" d="M-83 84C-42 83-29 47-55 52C-75 55-52 78-13 49"/>
        </>
      );
  }
}

/** 封面优先展示接口图片，留空、默认占位或加载失败时使用本地矢量图。 */
export function TalkLabIllustration({ title = '', cover, training = false }: {
  title?: string;
  cover?: string;
  training?: boolean;
}) {
  const [failedCover, setFailedCover] = useState('');
  const src = cover?.trim();
  if (src && src !== failedCover && !/(?:^|\/)(?:ai_train_cover_img|default(?:[-_]cover)?)\.(?:png|jpe?g|webp|svg)(?:[?#]|$)/i.test(src)) {
    return <img src={src} alt="" onError={() => setFailedCover(src)} />;
  }
  const scene = selectScene(title, training);
  return (
    <svg className="tl-illustration" aria-hidden="true" viewBox={training ? '-90 0 180 160' : '-160 0 320 160'}>
      <g transform={training ? 'translate(0 9) scale(.63 .95)' : undefined}>
        <path fill="#DCE7FF" d="M-107 136C-154 115-115 57-75 53C-27 49-41 6 21 11C78 17 123 58 119 99Q116 136 83 136Z"/>
        <ellipse cy="138" rx="119" ry="4" fill="#BFD1F5"/>
        <path fill="#F5B289" d="M-72 20L-69 27L-62 30L-69 33L-72 40L-75 33L-82 30L-75 27Z"/>
        <path fill="#83A6F1" d="M85 43L88 50L95 53L88 56L85 63L82 56L75 53L82 50Z"/>
        <circle cx="104" cy="76" r="4" fill="white"/>
      </g>
      <SceneArt scene={scene} />
    </svg>
  );
}
