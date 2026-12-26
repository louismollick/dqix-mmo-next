#include "host.h"
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "NitroSDK/Cache.h"


struct Struct_ov000_0215d63c {
    unsigned char unknown_0_[0xf78];
    signed char memberObjectIndices_f78_[4];
    unsigned char memberCount_f7c_;
};

extern "C" unsigned char * func_02053c6c(unsigned char*);
extern "C" void LoadToMainObjStandardPalette(const void *src, unsigned int offset, unsigned int size);

// USA: LoadPartyColorContrastColors_ov002_02161a8c
extern "C" ARM void LoadPartyColorContrastColors_ov002_02161a8c() {
    unsigned short contrastColors[2];
    unsigned short *contrastColor;
    contrastColors[1]           = 0x7fff;
    contrastColors[0]           = 0x2108;
    GameState *gameState       = GameState::GetInstance();
    Struct_ov000_0215d63c *party    = (Struct_ov000_0215d63c *)GetParty_02010828(gameState);
    unsigned char memberCount = party->memberCount_f7c_;
    for (unsigned char i = 0; i < memberCount; i++) {
        int memberIndex      = party->memberObjectIndices_f78_[i];
        contrastColor        = &contrastColors[1];
        GameObject *member = gameState->GetPartyMemberByIndex(memberIndex);
        if (member == 0) continue;
        unsigned char *memberData = func_02053c6c((unsigned char*)member);
        if (memberData == 0) continue;
        unsigned char colorIndex = memberData[0x56a];
        if (colorIndex == 1 || colorIndex == 15) contrastColor = &contrastColors[0];
        int paletteEntry = (memberIndex + 9) * 16;
        CleanInvalidateCacheRange((const void*)(contrastColor), 2);
        paletteEntry += 13;
        host_canvas_palette(contrastColor, contrastColor == contrastColors ? 2 : 10);
        LoadToMainObjStandardPalette(contrastColor, paletteEntry * 2, 2);
    }
}
