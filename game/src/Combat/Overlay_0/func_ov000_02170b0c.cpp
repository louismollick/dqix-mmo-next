#include "host.h"
#include <globaldefs.h>
#include "NitroSDK/Cache.h"

struct Struct_ov000_02170b0c {
    unsigned char unknown_0_[0x4c];
    int memberIndex_4c_;
    unsigned char unknown1_50_[0x3e8];
    float colorPulseAngle_438_;
    unsigned char colorPulseFlags_43c_;
};
extern unsigned short data_ov000_02184288;
extern unsigned short data_ov000_02184288_arg;
extern "C" double ComputeSine_02009424(double);
extern "C" void LoadToSubBGStandardPalette(const void*, unsigned int, unsigned int);

// USA: UpdatePanelColorPulse_ov000_02170b0c
extern "C" ARM void UpdatePanelColorPulse_ov000_02170b0c(Struct_ov000_02170b0c* panel, unsigned int ticks) {
    if (!(panel->colorPulseFlags_43c_ & 1)) return;
    if (panel->colorPulseFlags_43c_ & 2) {
        panel->colorPulseFlags_43c_ &= ~1;
        panel->colorPulseFlags_43c_ &= ~2;
        panel->colorPulseAngle_438_ = 0;
        data_ov000_02184288 = 0x7fff;
    } else {
        panel->colorPulseAngle_438_ += 0.2f * (float)ticks;
        while (3.1415925f <= panel->colorPulseAngle_438_) panel->colorPulseAngle_438_ -= 3.1415925f;
        float brightness = 1.0f - (float)ComputeSine_02009424((double)(panel->colorPulseAngle_438_));
        short redOffset = (short)(int)(21.0f * brightness);
        short greenOffset = (short)(int)(21.0f * brightness);
        short blueOffset = (short)(int)(-10.0f * brightness);
        data_ov000_02184288 = (short)(redOffset + 10) | ((short)(greenOffset + 10) << 5) | ((short)(blueOffset + 10) << 10);
    }
    int paletteOffset = (panel->memberIndex_4c_ + 2) << 5;
    CleanInvalidateCacheRange((const void*)(&data_ov000_02184288_arg), 2);
    host_window_tint(&data_ov000_02184288_arg, data_ov000_02184288);
    LoadToSubBGStandardPalette(&data_ov000_02184288_arg, paletteOffset + 0x1e, 2);
}
