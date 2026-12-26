#include "Graphics/Draw.h"
#define R(j,u) (u)
#include <globaldefs.h>
#include "NitroSDK/Graphics.h"
#include "Graphics/SPRSprite.h"

struct Struct_02075db0;
extern "C" int DrawOBJSPRSprite_02075db0(Struct_02075db0* sprite, int x, int y);

struct Struct_ov005_021537bc {
    unsigned char* pCorners_0_;
    unsigned int cornerSize_4_;
    unsigned char unknown_8_[0x28 - 8];
    unsigned int x_28_;
    unsigned int y_2c_;
    unsigned int width_30_;
    unsigned int height_34_;
    int depth_38_;
};

// USA: DrawSelectionFrame_ov005_021537bc
extern "C" ARM void DrawSelectionFrame_ov005_021537bc(void* frame, int cornerKind, unsigned short tint) {
    Struct_ov005_021537bc* selectionFrame = (Struct_ov005_021537bc*)frame;
    if (selectionFrame->pCorners_0_ == 0) return;
    unsigned int x = selectionFrame->x_28_;
    unsigned int y = selectionFrame->y_2c_;
    int left = (int)(x & ~0xfffU);
    int top = (int)(y & ~0xfffU);
    int right = (int)((x + selectionFrame->width_30_ - selectionFrame->cornerSize_4_) & ~0xfffU);
    int bottom = (int)((y + selectionFrame->height_34_ - selectionFrame->cornerSize_4_) & ~0xfffU);
    int cornerPositions[4][2] = {
        { left, top },
        { right, top },
        { left, bottom },
        { right, bottom }
    };
    for (int i = 0; i < 4; ++i) {
        int cornerX = cornerPositions[i][0];
        int cornerY = cornerPositions[i][1];
        switch (cornerKind) {
        case 0: {
            Draw::push();
            int depth = selectionFrame->depth_38_;
            Draw::translate(cornerX, cornerY, depth);
            *(unsigned short*)(selectionFrame->pCorners_0_ + i * 0x88 + 0x80) = tint;
            ((SPRSprite*)(selectionFrame->pCorners_0_ + i * 0x88))->DrawTextureScaleTranslate(0, 1);
            Draw::pop(1);
            break;
        }
        case 1:
            DrawOBJSPRSprite_02075db0((Struct_02075db0*)(selectionFrame->pCorners_0_ + i * 0x70),
                cornerX >> 12, cornerY >> 12);
            break;
        case 2: {
            unsigned char* corner = selectionFrame->pCorners_0_ + i * 0x28;
            *(int*)(corner + 0x14) = cornerX;
            *(int*)(corner + 0x18) = cornerY;
            break;
        }
        }
    }
}
