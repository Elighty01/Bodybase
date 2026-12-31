// A small door into libopus: one way in for speaking, one for listening. 16 000 samples a second, one channel.
#include <opus.h>
#define OUT __attribute__((used, visibility("default")))
OUT OpusEncoder *enc_new(int bps) { int e; OpusEncoder *o = opus_encoder_create(16000, 1, OPUS_APPLICATION_VOIP, &e); if (!o) return 0; opus_encoder_ctl(o, OPUS_SET_BITRATE(bps)); opus_encoder_ctl(o, OPUS_SET_COMPLEXITY(5)); opus_encoder_ctl(o, OPUS_SET_SIGNAL(OPUS_SIGNAL_VOICE)); opus_encoder_ctl(o, OPUS_SET_DTX(1)); return o; }
OUT int enc_run(OpusEncoder *o, const float *pcm, int n, unsigned char *to, int max) { return opus_encode_float(o, pcm, n, to, max); }
OUT void enc_end(OpusEncoder *o) { opus_encoder_destroy(o); }
OUT OpusDecoder *dec_new(void) { int e; return opus_decoder_create(16000, 1, &e); }
OUT int dec_run(OpusDecoder *d, const unsigned char *from, int len, float *pcm, int max) { return opus_decode_float(d, len ? from : 0, len, pcm, max, 0); }
OUT void dec_end(OpusDecoder *d) { opus_decoder_destroy(d); }
