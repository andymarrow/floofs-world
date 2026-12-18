// How each kind of post starts, and posts worth writing: what people search for, and the post that answers it.

export const KIND_HINTS = {
  list: 'Best desktop pets for Windows',
  compare: 'Floofs vs Shimeji',
  alternatives: 'Shimeji alternatives',
  guide: 'How to put a pet on your phone',
  article: 'Anything else',
}

const p = (text = '') => ({ t: 'p', text })
const h2 = (text = '') => ({ t: 'h2', text })
const item = () => ({ t: 'item', name: '', best: '', text: '', link: '', facts: [{ k: 'Price', v: '' }, { k: 'Works on', v: '' }] })
const faq = () => [{ q: '', a: '' }, { q: '', a: '' }, { q: '', a: '' }]

/** A new post of this kind, with the shape that kind of post usually has. */
export function starter(kind) {
  const base = { id: null, slug: '', kind, title: '', summary: '', description: '', cover: null, tags: [], author: 'The Floofs team', status: 'draft', body: [], faq: faq() }
  switch (kind) {
    case 'list':
      return { ...base, body: [p(), item(), item(), item(), item(), item(), h2('How we picked'), p(), { t: 'cta', text: '' }] }
    case 'alternatives':
      return {
        ...base, body: [p(), h2('Why look for an alternative'), p(), item(), item(), item(), item(),
          { t: 'table', caption: 'At a glance', head: ['', 'Price', 'Works on', 'Best for'], rows: [['', '', '', ''], ['', '', '', ''], ['', '', '', ''], ['', '', '', '']] },
          h2('How to choose'), p(), { t: 'cta', text: '' }],
      }
    case 'compare':
      return {
        ...base, body: [p(),
          { t: 'table', caption: 'At a glance', head: ['', 'Floofs', ''], rows: [['Works on', '', ''], ['Price', '', ''], ['What it does', '', ''], ['Best for', '', '']] },
          h2('Where Floofs is better'), p(), h2('Where the other one is better'), p(), h2('Which should you pick?'), p(), { t: 'cta', text: '' }],
      }
    case 'guide':
      return { ...base, body: [p(), h2('What you need'), { t: 'list', items: [''], ordered: false }, h2('Step 1'), p(), h2('Step 2'), p(), h2('Step 3'), p(), { t: 'cta', text: '' }] }
    default:
      return { ...base, body: [p(), h2(), p(), h2(), p()] }
  }
}

/** Posts worth writing, from what people search for. slug: the address it would have. */
export const IDEAS = [
  { kind: 'list', slug: 'best-desktop-pets', title: 'The best desktop pets for Windows and Mac', words: 'desktop pet, desktop pets, cute desktop pet' },
  { kind: 'alternatives', slug: 'shimeji-alternatives', title: 'Shimeji alternatives: cute pets that live on your screen', words: 'shimeji, shimeji alternative, shimeji for mac' },
  { kind: 'list', slug: 'best-virtual-pet-apps-android', title: 'The best virtual pet apps for Android', words: 'virtual pet app, pet app android, cute pet app' },
  { kind: 'compare', slug: 'floofs-vs-shimeji', title: 'Floofs vs Shimeji: which desktop pet is right for you?', words: 'floofs vs shimeji, shimeji' },
  { kind: 'guide', slug: 'status-bar-pet-android', title: 'How to put a little pet on your Android status bar', words: 'status bar pet, battery pet, notch pet android' },
  { kind: 'article', slug: 'what-is-a-desktop-pet', title: 'What is a desktop pet? From Neko to today', words: 'what is a desktop pet, desktop buddy, neko desktop' },
  { kind: 'compare', slug: 'floofs-vs-desktop-goose', title: 'Floofs vs Desktop Goose', words: 'desktop goose, desktop goose alternative' },
  { kind: 'alternatives', slug: 'pixel-pals-alternatives-android', title: 'Dynamic Island pets for Android: Pixel Pals alternatives', words: 'pixel pals android, dynamic island pet android' },
  { kind: 'list', slug: 'cute-desktop-pets-mac', title: 'Cute desktop pets for your Mac', words: 'desktop pet mac, mac desktop buddy, menu bar pet' },
  { kind: 'guide', slug: 'cute-windows-taskbar', title: 'How to make your Windows taskbar cute', words: 'cute taskbar, taskbar pet, windows desktop pet' },
  { kind: 'guide', slug: 'desktop-pet-battery-life', title: 'Do desktop pets drain your battery? What to look for', words: 'desktop pet battery, does shimeji use cpu' },
  { kind: 'article', slug: 'cozy-desktop-setup', title: 'A cozy desktop setup, with friends on the taskbar', words: 'cozy desktop, cute desktop setup, aesthetic desktop' },
]
