#include <globaldefs.h>
#include "Combat/Main/PackedStats.h"
enum { Enum_ov003_02167b34_2384 = 0x950 };
enum { Enum_ov003_02167b34_118 = 0x76 };
#include "GameState/GameState.h"


struct Struct_ov003_02167b34 {
    PackedStats stats_0_[3];
    PackedStats style_c_;
    unsigned char unknown_10_[0x138 - 0x10];
    int unknown_138_[0xd];
    unsigned short unknown_16c_[0xd];
    unsigned char unknown_186_[0x464 - 0x186];
    unsigned char unknown_464_[0x49c - 0x464];
    unsigned char unknown_49c_0_ : 1;
    unsigned char unknown_49d_[Enum_ov003_02167b34_2384 - 0x49d];
    int unknown_950_;
};

struct Struct_ov003_02167b34_2;
struct Struct_ov003_02167b34_3 {
    unsigned char unknown_0_[0x10];
    void* pMenuLayout_10_;
    unsigned char unknown_14_[Enum_ov003_02167b34_118 - 0x14];
    signed char unknown_76_;
};

extern "C" void* func_02053c6c(unsigned char* arg0);
extern "C" void CalculatePartyMemberStats_02083e28(void* memberData, int outStats);
extern "C" void FillMemberInfoPanelProfile_ov003_02167e28(Struct_ov003_02167b34_3* memberInfoPanel, BaseCombatStats* name, int gender, unsigned char vocation, int revocationCount, int level, int experience);
extern "C" void func_ov003_02167fa4(Struct_ov003_02167b34_3* arg0, int arg1, unsigned char* arg2);
extern "C" void func_ov003_02168088(struct Struct_ov003_02167b34_2* arg0, int* arg1);
extern "C" void OpenMenuLayoutWindow_020813ec(void* menuLayout, int windowId);

static inline BaseCombatStats* inline_02069120(GameObject* arg0) { SDK_NULL_ASSERT(arg0); return arg0->baseStats_; }

// USA: func_ov003_02167b34
extern "C" ARM void func_ov003_02167b34(Struct_ov003_02167b34_3* arg0) {
    GameObject* var0 = GetPartyMemberBaseByIndex_0200ff1c(GameState::GetInstance(), arg0->unknown_76_);
    if (var0 == 0) return;
    Struct_ov003_02167b34* var1 = (Struct_ov003_02167b34*)func_02053c6c((unsigned char*)var0);
    CalculatePartyMemberStats_02083e28(var1, 0);
    FillMemberInfoPanelProfile_ov003_02167e28(arg0, inline_02069120(var0), var1->unknown_49c_0_, var1->unknown_950_, var1->unknown_186_[var1->unknown_950_], var1->unknown_16c_[var1->unknown_950_], var1->unknown_138_[var1->unknown_950_]);
    func_ov003_02167fa4(arg0, var1->unknown_950_ & 0xff, var1->unknown_464_);
    int var2[12];
    for (int i = 0; i < 3; ++i) {
        var2[3 * i] = var1->stats_0_[i].unknown_0_0_;
        var2[3 * i + 1] = var1->stats_0_[i].unknown_1_2_;
        var2[3 * i + 2] = var1->stats_0_[i].unknown_2_4_;
    }
    var2[9] = var0->baseStats_->primaryStats.attack;
    var2[10] = var0->baseStats_->primaryStats.defense;
    var2[11] = var1->style_c_.unknown_0_0_;
    func_ov003_02168088((struct Struct_ov003_02167b34_2*)arg0, var2);
    OpenMenuLayoutWindow_020813ec(arg0->pMenuLayout_10_, 0);
}
