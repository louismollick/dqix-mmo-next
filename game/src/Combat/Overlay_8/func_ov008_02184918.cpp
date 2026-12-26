#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "World/Object3D.h"

struct Struct_ov008_02184918 { char unknown_0_[0xb10]; signed char state_b10_; char unknown_b11_[0xb18 - 0xb11]; unsigned int flags_b18_; };

// USA: DrawBattleRecords3D_ov008_02184918
extern "C" ARM void DrawBattleRecords3D_ov008_02184918(struct Struct_ov008_02184918* battleRecords) {
    signed char state = battleRecords->state_b10_;
    if (state == 0 || state == 0xe) return;
    if (battleRecords->flags_b18_ & 0x80) return;
    Draw::push();
    ((Object3D*)((char*)battleRecords + 0x790))->Draw(0);
    Draw::pop(1);
}
