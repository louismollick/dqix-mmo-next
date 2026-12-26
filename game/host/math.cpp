// Matrix writes and fixed-point math.
#include "host.h"
#include "NitroSDK/Matrix.h"

#define ONE 0x1000
static inline void write(void* out, const int* from, int count) { __builtin_memcpy(out, from, count * 4); }
#define WRITE(...) const int m[] = { __VA_ARGS__ }; write(out, m, sizeof(m) / 4)

extern "C" void Mat3x3_WriteIdentity(Matrix3x3* out) { WRITE(ONE, 0, 0, 0, ONE, 0, 0, 0, ONE); }
extern "C" void Mat3x3_WriteRotationY(Matrix3x3* out, int s, int c) { WRITE(c, 0, -s, 0, ONE, 0, s, 0, c); }
extern "C" void Mat3x3_WriteRotationZ(Matrix3x3* out, int s, int c) { WRITE(c, s, 0, -s, c, 0, 0, 0, ONE); }
extern "C" void Mat4x3_WriteIdentity(Matrix4x3* out) { WRITE(ONE, 0, 0, 0, ONE, 0, 0, 0, ONE, 0, 0, 0); }
extern "C" void Mat4x3_WriteRotationX(Matrix4x3* out, int s, int c) { WRITE(ONE, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0); }
extern "C" void Mat4x3_WriteRotationY(Matrix4x3* out, int s, int c) { WRITE(c, 0, -s, 0, ONE, 0, s, 0, c, 0, 0, 0); }
extern "C" void Mat4x3_WriteRotationZ(Matrix4x3* out, int s, int c) { WRITE(c, s, 0, -s, c, 0, 0, 0, ONE, 0, 0, 0); }
extern "C" void Mat4x4_WriteIdentity(Matrix4x4* out) { WRITE(ONE, 0, 0, 0, 0, ONE, 0, 0, 0, 0, ONE, 0, 0, 0, 0, ONE); }

extern "C" void Mat4x3_ConvertTo4x4(const Matrix4x3* in, Matrix4x4* out)
{
    for (int i = 0; i < 4; i++)
    {
        for (int j = 0; j < 3; j++) out->entries[i * 4 + j] = in->entries[i * 3 + j];
        out->entries[i * 4 + 3] = i == 3 ? ONE : 0;
    }
}

extern "C" void Mat4x4_ConvertTo4x3(const Matrix4x4* in, Matrix4x3* out)
{
    for (int i = 0; i < 4; i++)
        for (int j = 0; j < 3; j++) out->entries[i * 3 + j] = in->entries[i * 4 + j];
}

extern "C" unsigned int CountLeadingZeros_020c9a4c(unsigned int value) { return value ? __builtin_clz(value) : 32; }

// Some callers start a calculation and read it later, sometimes at two
// precisions. Only these two results survive a call, independently.
static int64_t quotient = 0xffffffffLL; // initial 32-bit 0 / 0
static uint32_t root;

extern "C" int64_t _ll_sdiv(int64_t, int64_t);

static int64_t divide(int64_t n, int64_t d)
{
    // The compiler helper wraps INT64_MIN / -1 but has a different zero case.
    quotient = d ? _ll_sdiv(n, d) : (n < 0 ? 1 : -1);
    return quotient;
}

extern "C" int FastIntDivide(int n, int d)
{
    divide(n, d);
    // Only 32-bit division by zero inverts the upper word.
    if (!d) quotient ^= 0xffffffff00000000ULL;
    return (int)quotient;
}

extern "C" int FastIntModulus(int n, int d)
{
    FastIntDivide(n, d);
    return (int)(n - quotient * d);
}

extern "C" void fix32_QueueComputeQuotient(int n, int d) { divide((int64_t)n * (1LL << 32), d); }
extern "C" void fix32_QueueComputeReciprocal(int d) { fix32_QueueComputeQuotient(ONE, d); }
extern "C" int64_t GetHardwareDividerResult() { return quotient; }
extern "C" int fix32_GetDivisionResult() { return (int)((quotient + 0x80000) >> 20); }

extern "C" int fix32_Divide(int n, int d)
{
    fix32_QueueComputeQuotient(n, d);
    return fix32_GetDivisionResult();
}

static uint32_t squareRoot(uint64_t left)
{
    uint64_t value = 0;
    for (uint64_t bit = 1ULL << 62; bit != 0; bit >>= 2)
    {
        if (left >= value + bit)
        {
            left -= value + bit;
            value = (value >> 1) + bit;
        }
        else value >>= 1;
    }
    root = (uint32_t)value;
    return root;
}

extern "C" int fix32_GetSqrtResult() { return (root + 0x200) >> 10; }

extern "C" int fix32_Sqrt(int x)
{
    if (x <= 0) return 0;
    squareRoot((uint64_t)x << 32);
    return fix32_GetSqrtResult();
}

static uint64_t square(int x) { return (int64_t)x * x; }
static uint64_t lengthSquared(const Vector3fix* v) { return square(v->x) + square(v->y) + square(v->z); }

extern "C" int Vector3fix_Length(const Vector3fix* v)
{
    return (int)(squareRoot(lengthSquared(v) << 2) + 1) >> 1;
}

extern "C" int Vector3fix_Distance(const Vector3fix* a, const Vector3fix* b)
{
    Vector3fix difference = {a->x - b->x, a->y - b->y, a->z - b->z};
    return Vector3fix_Length(&difference);
}

extern "C" void Vector3fix_Normalize(const Vector3fix* v, Vector3fix* out)
{
    uint64_t squared = lengthSquared(v);
    int twiceLength = (int)squareRoot(squared << 2);
    int64_t scale = divide(1LL << 56, (int64_t)squared) * twiceLength;
    out->x = (int)((scale * v->x + (1LL << 44)) >> 45);
    out->y = (int)((scale * v->y + (1LL << 44)) >> 45);
    out->z = (int)((scale * v->z + (1LL << 44)) >> 45);
}

/** Vector3i's assignment, which the original has as a function of its own. */
extern "C" void _ZN8Vector3iaSERKS_(int* dst, const int* src)
{
    for (int i = 0; i < 3; i++) dst[i] = src[i];
}
