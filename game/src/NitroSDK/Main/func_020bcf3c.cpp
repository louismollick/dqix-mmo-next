#include <globaldefs.h>
#include "host.h"

extern "C" void func_020d1f0c(unsigned long arg0, unsigned long arg1, int arg2, int arg3);
extern "C" int DequeueValue_020c7ea0(void* queue, void** value, int flags);
extern "C" void func_020bbe94(int arg0);
extern "C" void func_020bbe64(int arg0);
extern "C" void func_020bbef8(int arg0);
extern "C" void func_020d2104(int arg0, int arg1, int arg2, int arg3);

struct Struct_0210fdbc {
    int unknown_0_;
    int unknown_4_;
    int unknown_8_;
    void* unknown_c_;
    void* unknown_10_;
    unsigned long unknown_14_;
    unsigned long unknown_18_;
    int unknown_1c_;
    unsigned long unknown_20_;
    unsigned long unknown_24_;
    unsigned long unknown_28_;
    int unknown_2c_;
};

struct Struct_0210fd74 {
    char unknown_0_[0x48];
    int unknown_48_;
};

extern Struct_0210fd74 data_0210fd74;
extern Struct_0210fdbc data_0210fdbc;
extern char data_0210fd7c;

// USA: func_020bcf3c
extern "C" ARM void func_020bcf3c(void) {
    Struct_0210fdbc* var0 = &data_0210fdbc;
    int var2;

    if (!data_0210fd74.unknown_48_)
        return;

    var2 = var0->unknown_2c_ >= 0 ? 1 : 0;

    func_020d1f0c(var0->unknown_24_, var0->unknown_28_, var2 ? 1 << var0->unknown_2c_ : 0, 0);

    if (var2) {
        FlushSoundCommands();

        while (DequeueValue_020c7ea0(&data_0210fd7c, NULL, 0)) {
        }
    }

    if (var0->unknown_28_)
        func_020bbe94(var0->unknown_28_);
    if (var0->unknown_20_)
        func_020bbe64(var0->unknown_20_);
    if (var2)
        func_020bbef8(var0->unknown_2c_);

    if (var0->unknown_4_ == 1)
        func_020d2104(0, 0, 0, 0);

    var0->unknown_0_ = 0;
}
