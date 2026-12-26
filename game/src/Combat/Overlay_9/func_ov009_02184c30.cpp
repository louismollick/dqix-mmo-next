#include "Graphics/Draw.h"
// USA: func_ov009_02184c30
#include <globaldefs.h>
#include "Resource/CharacterCreationUI.h"

extern "C" void DrawCharacterModel_ov023_021e5628(void*, void*);

extern "C" ARM void func_ov009_02184c30(void* arg0) {
    CompanionCreationMenu_ov009_021842a0* var0 = (CompanionCreationMenu_ov009_021842a0*)arg0;
    if (var0->step_c58_ == 0 || var0->step_c58_ == 12)
        return;
    Draw::push();
    DrawCharacterModel_ov023_021e5628(var0->pShownModel_7f8_, 0);
    if (var0->flags_d9c_ & 0x200) {
        var0->unknown_878_.Draw(true);
        var0->unknown_cd8_.Draw(true);
    }
    Draw::pop(1);
}
