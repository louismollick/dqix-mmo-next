#include "host.h"
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "std_library_functions.h"
#include "Graphics/BGLayer.h"

extern "C" void* FindPartyMemberPanel_ov000_02161318(void* battleUI, int memberIndex);
extern "C" double ComputeSine_02009424(double angle);

struct Struct_ov000_02174e50 {
    char unknown_0_[0x24];
    unsigned char flags_24_;
    char unknown_25_[0x40 - 0x25];
    float flashAngle_40_;
    char unknown1_44_[0x80 - 0x44];
    unsigned short flashColor_80_;
};

// USA: UpdateShakingPanelColor_ov000_02174e50
extern "C" ARM void UpdateShakingPanelColor_ov000_02174e50(char* battleUI, int memberIndex) {
    GameState::GetInstance();
    struct Struct_ov000_02174e50* panel = (struct Struct_ov000_02174e50*)FindPartyMemberPanel_ov000_02161318(battleUI, memberIndex);
    if (panel != NULL) {
        float angle = panel->flashAngle_40_;
        if (3.14f <= angle) {
            unsigned short white = 0x7fff;
            memcpy(*(void**)(battleUI + 0x178), &white, 2);
            host_canvas_palette(*(void**)(battleUI + 0x178), 10);
            ((BGLayer*)(battleUI + 0x8c4))->UploadPaletteData(memberIndex + 2, 0xf, (const void*)(*(void**)(battleUI + 0x178)), 2);
            panel->flags_24_ &= ~8;
            panel->flashAngle_40_ = 0.0f;
            panel->flashColor_80_ = 0x7fff;
        } else {
            float whiteness = ComputeSine_02009424((double)(angle * 2.0f));
            if (whiteness < 0.0f) {
                whiteness = 0.0f - whiteness;
            }
            whiteness = 1.0f - whiteness;
            int green = (int)(16.0f * whiteness) + 15;
            int blue = (int)(31.0f * whiteness);
            if (green > 31) green = 31;
            if (blue > 31) blue = 31;
            unsigned short flashColor = 0x1f | (green << 5) | (blue << 10);
            memcpy(*(void**)(battleUI + 0x178), &flashColor, 2);
            host_window_tint(*(void**)(battleUI + 0x178), flashColor);
            ((BGLayer*)(battleUI + 0x8c4))->UploadPaletteData(memberIndex + 2, 0xf, (const void*)(*(void**)(battleUI + 0x178)), 2);
            panel->flashColor_80_ = flashColor;
        }
    }
}
