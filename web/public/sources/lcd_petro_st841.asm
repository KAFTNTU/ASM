; ST841 / ADuC841, LCD peripheral address 08h.
; P0.7..4 = DB7..4, P0.0 = RS. R/W is tied low on the board.
; Conservative delays for the real LCD, including a full 4-bit reset.

ORG 0000h
    LJMP START

ORG 0030h
START:
    MOV SP,#2Fh
    CLR EA
    SETB P3.6
    MOV P2,#00h

    MOV R3,#20
POWER_WAIT:
    ACALL LCD_WAIT
    DJNZ R3,POWER_WAIT

    ; Restore a known interface state, even after an MCU-only reset.
    MOV A,#030h
    ACALL WRIT
    ACALL LCD_WAIT
    MOV A,#030h
    ACALL WRIT
    ACALL LCD_WAIT
    MOV A,#030h
    ACALL WRIT
    ACALL LCD_WAIT
    MOV A,#020h
    ACALL WRIT
    ACALL LCD_WAIT

    MOV A,#028h
    ACALL LCD_CMD
    MOV A,#008h
    ACALL LCD_CMD
    MOV A,#001h
    ACALL LCD_CMD
    MOV A,#006h
    ACALL LCD_CMD
    MOV A,#00Ch
    ACALL LCD_CMD

    MOV A,#080h
    ACALL LCD_CMD
    MOV DPTR,#TEXT_ASCII
    ACALL PRINT_TEXT

    MOV A,#0C0h
    ACALL LCD_CMD
    MOV DPTR,#TEXT_CYRILLIC
    ACALL PRINT_TEXT

HOLD:
    SJMP HOLD

PRINT_TEXT:
    CLR A
    MOVC A,@A+DPTR
    JZ TEXT_DONE
    ACALL LCD_DATA
    INC DPTR
    SJMP PRINT_TEXT
TEXT_DONE:
    RET

LCD_CMD:
    MOV R2,#00h
    SJMP LCD_BYTE
LCD_DATA:
    MOV R2,#01h
LCD_BYTE:
    MOV R4,A
    ANL A,#0F0h
    ORL A,R2
    ACALL WRIT
    MOV A,R4
    SWAP A
    ANL A,#0F0h
    ORL A,R2
    ACALL WRIT
    ACALL LCD_WAIT
    RET

WRIT:
    MOV P2,#00h
    MOV P0,A
    MOV R7,#20
DATA_SETUP:
    DJNZ R7,DATA_SETUP
    MOV P2,#008h
    MOV R7,#20
ENABLE_HOLD:
    DJNZ R7,ENABLE_HOLD
    MOV P2,#00h
    RET

; At least about 5 ms on a single-cycle CPU at up to 20 MHz.
; Covers clear/home as well as ordinary LCD instructions.
LCD_WAIT:
    MOV R5,#200
WAIT_OUTER:
    MOV R6,#250
WAIT_INNER:
    DJNZ R6,WAIT_INNER
    DJNZ R5,WAIT_OUTER
    RET

TEXT_ASCII:
    DB 050h,045h,054h,052h,04Fh,00h
TEXT_CYRILLIC:
    DB 0A8h,065h,0BFh,070h,06Fh,00h

END
