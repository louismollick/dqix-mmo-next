#include <globaldefs.h>

struct Struct_02001878_2 {
    unsigned int unknown_0_0_ : 2;
    unsigned int openMode_0_2_ : 3;
    unsigned int unknown_0_5_ : 2;
    unsigned int streamKind_0_7_ : 3;
    unsigned int unknown_1_2_ : 2;
    unsigned int unknown_1_4_ : 1;
};

struct Struct_02001878 {
    unsigned int accessState_0_0_ : 3;
    unsigned int unknown_0_3_ : 1;
};

struct Struct_02001878_3 {
    unsigned long unknown_0_;
    Struct_02001878_2 modeBits_4_;
    Struct_02001878 stateBits_8_;
    unsigned char unknown_c_;
    unsigned char hasError_d_;
    unsigned char unknown_e_[2];
    unsigned short unknown_10_[2];
    unsigned int unknown_14_;
    unsigned char* unknown_18_;
    unsigned int unknown_1c_;
    unsigned char* unknown_20_;
    unsigned int unknown_24_;
    unsigned int unknown_28_;
    unsigned int unknown_2c_;
    unsigned int unknown_30_;
    void* unknown_34_;
    void* unknown_38_;
    void* unknown_3c_;
    void* unknown_40_;
    void* unknown_44_;
};

extern "C" int func_0200173c(void);
extern "C" int func_020017f0(Struct_02001878_3* arg0, unsigned int* arg1);

// USA: FlushStream_02001878
extern "C" ARM int FlushStream_02001878(Struct_02001878_3* stream) {
    if (stream == 0) {
        return func_0200173c();
    }

    if (stream->hasError_d_ != 0 || stream->modeBits_4_.streamKind_0_7_ == 0) {
        return -1;
    }

    if (stream->modeBits_4_.openMode_0_2_ == 1) {
        return 0;
    }

    if (stream->stateBits_8_.accessState_0_0_ >= 3) {
        stream->stateBits_8_.accessState_0_0_ = 2;
    }

    if (stream->stateBits_8_.accessState_0_0_ == 2) {
        stream->unknown_24_ = 0;
    }

    if (stream->stateBits_8_.accessState_0_0_ != 1) {
        stream->stateBits_8_.accessState_0_0_ = 0;
        return 0;
    }

    if (func_020017f0(stream, 0) != 0) {
        stream->hasError_d_ = 1;
        stream->unknown_24_ = 0;
        return -1;
    }

    stream->stateBits_8_.accessState_0_0_ = 0;
    stream->unknown_14_ = 0;
    stream->unknown_24_ = 0;
    return 0;
}
