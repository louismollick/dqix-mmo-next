#include "host.h"
#include <globaldefs.h>
#include "Resource/MessageSystem.h"

struct TextureVRAMArea_0203d028 {
    unsigned int unknown_0_[10];
    unsigned int savedImageState_28_[10];
    unsigned int imageAllocation_50_;
};

struct Struct_02107800_4 {
    unsigned char* unknown_0_;
};

extern Struct_02107800_4 data_02107800;

extern "C" void SetGlyphEntry_020416e0(Struct_0204166c*, unsigned char, int, int, int, int, unsigned char);

static inline unsigned int inline_020459b8(TextureVRAMArea_0203d028* arg0) {
    return (arg0->imageAllocation_50_ << 16) >> 13;
}

// USA: AddMessageGlyph_020459b8
extern "C" ARM int AddMessageGlyph_020459b8(MessageWindow_02021b84* arg0, unsigned char arg1, FontGlyph_020420e8* arg2,
                                 unsigned char arg3) {
    if (arg2 == NULL) {
        return 0;
    }
    unsigned char* var0 = data_02107800.unknown_0_;
    unsigned char* var1 = arg0->unknown_17b8_;
    Struct_0204166c* var2 = arg0->unknown_9b8_;
    int var3 = arg0->func_02042a90(arg0->unknown_2cc_, 4);
    if (var3 < 0) {
        return 0;
    }
    for (int var4 = 0; var4 < 0x80; var4++) {
        if (var1[var4] == 0) {
            if (arg0->pTextureArena_1e28_ != NULL) {
                unsigned char* var5 = var0 + (var3 << 7);
                Struct_0204166c* var6 = &var2[var4];
                // Only texture windows need a copy of the ROM letter. Keep the
                // original upload queue and staging slot lifetime.
                int style = 0;
                if (!arg0->isDrawnOnBG_19cc_) {
                    style = (arg0->messageFlags_195b_ & 0x80) ? 2 : (arg0->messageFlags_195b_ & 2) ? 1 : 0;
                    host_glyph(var5, arg2, arg3, style);
                }
                SetGlyphEntry_020416e0(var6, arg1, (int)arg2, (int)var5, var3,
                                          (var4 << 7) + inline_020459b8(arg0->pTextureArena_1e28_), arg3);
                var6->unknown_16_2_ = style == 2;
                var6->unknown_16_1_ = style == 1;
            }
            var1[var4] = 1;
            return var4;
        }
    }
    return 0;
}
