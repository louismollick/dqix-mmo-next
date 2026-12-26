#include <globaldefs.h>
#include "NitroSDK/Cache.h"
#include <std_library_functions.h>
#include "Graphics/BGLayer.h"

extern "C" int GetTextWindowCharacterBase_02050064(void* textWindow);
extern "C" void DrawTextWindowCursorMark_0204fa0c(void* textWindow, short x, short y);

struct BGLayer_0204ffc0 {
    char unknown_0_[0x1c];
    unsigned char isSubScreen_1c_0_ : 4;
    unsigned char bgIndex_1c_4_ : 4;
};

struct TextWindow_0204ffc0_2 {
    char unknown_0_[0x4];
    BGLayer_0204ffc0* pBGLayer_4_;      // 0x4
    void* pCharacterData_8_;                  // 0x8
    char unknown_c_[0xa0-0xc];
    int characterDataOffset_a0_;                 // 0xa0
    int characterDataSize_a4_;                    // 0xa4
    char unknown_a8_[0xbc-0xa8];
    short cursorMarkX_bc_;                   // 0xbc
    short cursorMarkY_be_;                   // 0xbe
    char unknown_c0_[0xc5-0xc0];
    unsigned char flags_c5_;        // 0xc5
};

// USA: ShowTextWindowCursorMark_0204ffc0
extern "C" ARM void ShowTextWindowCursorMark_0204ffc0(TextWindow_0204ffc0_2* textWindow, int) {
    if (textWindow->pBGLayer_4_ == NULL || textWindow->pCharacterData_8_ == NULL)
        return;
    unsigned char isSubScreen = textWindow->pBGLayer_4_->isSubScreen_1c_0_;
    unsigned char bgIndex = textWindow->pBGLayer_4_->bgIndex_1c_4_;
    int characterBase = GetTextWindowCharacterBase_02050064(textWindow);
    if (!characterBase)
        return;
    if (characterBase) {
        memcpy(textWindow->pCharacterData_8_, (void*)(characterBase + textWindow->characterDataOffset_a0_), textWindow->characterDataSize_a4_);
    }
    textWindow->flags_c5_ |= 0x40;
    DrawTextWindowCursorMark_0204fa0c(textWindow, textWindow->cursorMarkX_bc_, textWindow->cursorMarkY_be_);
    void (*loadProc)(void*, int, unsigned int) = (void(*)(void*, int, unsigned int))((int)GetCharVRAMLoadProc(isSubScreen, bgIndex));
    CleanInvalidateCacheRange((const void*)(textWindow->pCharacterData_8_), textWindow->characterDataSize_a4_);
    loadProc(textWindow->pCharacterData_8_, textWindow->characterDataOffset_a0_, textWindow->characterDataSize_a4_);
}
