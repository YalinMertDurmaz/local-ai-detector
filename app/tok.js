import { Tokenizer } from '@huggingface/tokenizers';
// tok.bin: [text length, number of tokens, number of merges] + one token per line + merge pairs (train/trim_tok.py)
const SP = ['<pad>', '<eos>', '<bos>', '<unk>', '<mask>'];
export function tokenizer(b) {
  const [tx, nv, nm] = new Uint32Array(b.buffer, b.byteOffset, 3),
    T = new TextDecoder().decode(b.subarray(12, 12 + tx)).split('\n'),
    P = new Uint32Array(b.buffer, b.byteOffset + 12 + tx + ((4 - (tx % 4)) % 4), nm * 2),
    vocab = Object.create(null),
    merges = new Array(nm);
  if (T.length !== nv) throw new Error('Sözlük bozuk');
  T.forEach((t, i) => (vocab[t] = i));
  for (let i = 0; i < nm; i++) merges[i] = [T[P[2 * i]], T[P[2 * i + 1]]];
  return new Tokenizer(
    {
      version: '1.0',
      truncation: null,
      padding: null,
      added_tokens: SP.map((content, id) => ({
        id,
        content,
        single_word: false,
        lstrip: id === 4,
        rstrip: false,
        normalized: false,
        special: true,
      })),
      normalizer: { type: 'Replace', pattern: { String: ' ' }, content: '▁' },
      pre_tokenizer: { type: 'Metaspace', replacement: '▁', prepend_scheme: 'always', split: true },
      post_processor: {
        type: 'TemplateProcessing',
        single: [
          { SpecialToken: { id: '<bos>', type_id: 0 } },
          { Sequence: { id: 'A', type_id: 0 } },
          { SpecialToken: { id: '<eos>', type_id: 0 } },
        ],
        pair: [],
        special_tokens: {
          '<bos>': { id: '<bos>', ids: [2], tokens: ['<bos>'] },
          '<eos>': { id: '<eos>', ids: [1], tokens: ['<eos>'] },
        },
      },
      decoder: { type: 'Fuse' },
      model: {
        type: 'BPE',
        dropout: null,
        unk_token: '<unk>',
        continuing_subword_prefix: null,
        end_of_word_suffix: null,
        fuse_unk: true,
        byte_fallback: true,
        ignore_merges: false,
        vocab,
        merges,
      },
    },
    {
      bos_token: '<bos>',
      eos_token: '<eos>',
      unk_token: '<unk>',
      pad_token: '<pad>',
      mask_token: '<mask>',
      clean_up_tokenization_spaces: false,
      model_max_length: 8192,
    },
  );
}
