#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "GameState/GameState.h"

enum { Enum_ov003_021600b8_796 = 0x31c };

extern "C" int GetProtagonistObjectIndex_020100a8(GameState* gameState);
extern "C" GameObject* GetPartyMemberBaseByIndex_0200ff1c(GameState* gameState, int index);
struct Vector3i;
extern "C" void DrawGameObject_02032fdc(void* gameObject, int isClippingApplied, int drawnPosition);

struct Struct_ov003_021600b8 { char unknown_0_[Enum_ov003_021600b8_796]; int unknown_31c_; void* unknown_320_; };

// USA: func_ov003_021600b8
extern "C" ARM void func_ov003_021600b8(Struct_ov003_021600b8* arg0) {
    GameState* var0 = GameState::GetInstance();
    if (arg0->unknown_31c_ == 0 || arg0->unknown_320_ == 0) return;
    int var1 = GetProtagonistObjectIndex_020100a8(var0);
    GameObject* var2 = GetPartyMemberBaseByIndex_0200ff1c(var0, var1);
    if (var2 == 0) return;
    *(Vector3i*)((int*)((char*)arg0->unknown_320_ + 0x44)) = *(Vector3i const*)(&var2->obj3D_.position_.x);
    Draw::push();
    DrawGameObject_02032fdc(arg0->unknown_320_, 0, 0);
    Draw::pop(1);
}

