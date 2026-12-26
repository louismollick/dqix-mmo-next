#include <globaldefs.h>



void AwaitDMACompletion(int id);
extern "C" int func_020ce7a4(void);
extern "C" void BusyWait_020c976c(unsigned int id);
extern "C" void func_020d1294(int arg0, int arg1);
extern "C" void func_020c9be0(void);

// USA: func_020d11a8
extern "C" ARM void func_020d11a8(void) {
    int var0 = 1;
    AwaitDMACompletion(0);
    AwaitDMACompletion(var0);
    AwaitDMACompletion(2);
    AwaitDMACompletion(3);

    int var1 = *(volatile unsigned short*)0x27fffa8;
    int var2 = (var1 & 0x8000) >> 15;
    if (var2 != 0) {
        int var3 = func_020ce7a4();
        if (var3 == 4) {
            do {
                BusyWait_020c976c(0xa3a47);
                var3 = func_020ce7a4();
            } while (var3 == 4);
        }
        if (var3 == 0) var0 = 0;
    }
    if (var0 != 0) {
        func_020d1294(1, 1);
    }
    func_020c9be0();
}
