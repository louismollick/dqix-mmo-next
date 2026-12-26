#include <globaldefs.h>

enum { Enum_ov025_021e5e1c_2481 = 0x9b1, Enum_ov025_021e5e1c_2482 = 0x9b2, Enum_ov025_021e5e1c_2456 = 0x998 };


extern "C" int GetMessageWindow_020421a0();
extern "C" void StartMessage_0204500c(void* window, void* text, int arg2, int arg3);
extern "C" void SetMessageWindowRect_02042b98(void* window, int x, int y, int width, int height);

struct Struct_ov025_021e5e1c { char unknown_0_[8]; void* unknown_8_; };

// USA: func_ov025_021e5e1c
extern "C" ARM int func_ov025_021e5e1c(struct Struct_ov025_021e5e1c* arg0) {
    int var0 = GetMessageWindow_020421a0();
    void* var1 = arg0->unknown_8_;
    StartMessage_0204500c((void*)var0, var1, 0, 0xe3);
    *(unsigned char*)(var0 + 0x1000 + Enum_ov025_021e5e1c_2481) = 0;
    SetMessageWindowRect_02042b98((void*)var0, 2, 0x92, 0xfc, 0x4a);
    *(unsigned char*)(var0 + 0x1000 + Enum_ov025_021e5e1c_2482) = 0;
    *(int*)(var0 + Enum_ov025_021e5e1c_2456) = 1;
    return 1; // Advance to the next battle command after opening the message.
}
