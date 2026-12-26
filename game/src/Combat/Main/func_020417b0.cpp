#include "host.h"
#include <globaldefs.h>
#include "Resource/MessageGlyphSlot.h"

extern int gMessageGlyphPaletteAddress_021077fc;

struct Struct_020417b0 {
    int unknown_0_;
    int top_4_;
};

// USA: DrawGlyphQuad_020417b0
extern "C" ARM void DrawGlyphQuad_020417b0(Struct_0204166c* slot, int colour, Struct_020417b0* bounds, int alpha) {
    if (slot->bitmapIndex_8_ < 0 || slot->isUploadPending_16_0_ || !alpha) return;
    DrawMessageGlyph(slot->x_c_, slot->y_10_, (short)slot->z_14_, slot->textureVRAMOffset_4_,
                     gMessageGlyphPaletteAddress_021077fc, colour, alpha, bounds ? bounds->top_4_ : slot->y_10_);
}
