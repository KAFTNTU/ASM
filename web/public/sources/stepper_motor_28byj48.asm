; ST841 stepper motor on P13/P14, peripheral latch 09h.
; Two-coil full-step drive. Each stage is about 10% faster.
; Dash = warm-up, then five displayed speed levels.
; Level 5 runs at the confirmed former level 8 speed (delay 125).

MAX_STAGE EQU 016h  ; table index 22; display stays at 5
STAGE_STEPS EQU 020h ; internal RAM, below stack at 30h

ORG 0000h
    LJMP START

ORG 0030h
START:
    MOV SP,#2Fh
    SETB P3.6          ; external bus: transmit mode
    MOV R7,#00h        ; phase index 0..3
    MOV R1,#00h        ; steps in current speed stage
    MOV R3,#00h        ; speed stage
    ACALL BLANK_DIGITS
    ACALL LOAD_SPEED

NEXT_PHASE:
    MOV DPTR,#PHASES
    MOV A,R7
    MOVC A,@A+DPTR
    MOV P0,A           ; phase pattern
    MOV P2,#09h        ; select motor latch
    NOP
    NOP
    MOV P2,#00h        ; falling address edge commits P0
    ACALL PAUSE

    INC R1
    MOV A,R1
    CJNE A,STAGE_STEPS,PHASE_ADVANCE
    MOV R1,#00h
    CJNE R3,#MAX_STAGE,FASTER
    SJMP PHASE_ADVANCE
FASTER:
    INC R3
    ACALL LOAD_SPEED

PHASE_ADVANCE:
    INC R7
    CJNE R7,#04h,NEXT_PHASE
    MOV R7,#00h
    SJMP NEXT_PHASE

LOAD_SPEED:
    MOV DPTR,#SPEED_TABLE
    MOV A,R3
    ADD A,R3
    MOV R0,A
    MOVC A,@A+DPTR
    MOV R4,A
    MOV A,R0
    INC A
    MOVC A,@A+DPTR
    MOV R2,A
    MOV DPTR,#DWELL_TABLE
    MOV A,R3
    MOVC A,@A+DPTR
    MOV STAGE_STEPS,A
    MOV DPTR,#LEVEL_CODES
    MOV A,R3
    MOVC A,@A+DPTR
    MOV P0,A           ; active-low 7-segment pattern for levels 1..5
    MOV P2,#01h        ; rightmost display digit
    NOP
    NOP
    MOV P2,#00h
    RET

BLANK_DIGITS:
    MOV P0,#0FFh       ; clear the three unused display digits
    MOV R0,#02h
BLANK_NEXT:
    MOV A,R0
    MOV P2,A
    NOP
    NOP
    MOV P2,#00h
    INC R0
    CJNE R0,#05h,BLANK_NEXT
    RET

PAUSE:
    MOV A,R4
    MOV R5,A
PAUSE_REPEAT:
    MOV A,R2
    MOV R6,A
PAUSE_OUTER:
    MOV R0,#0FFh
PAUSE_INNER:
    DJNZ R0,PAUSE_INNER
    DJNZ R6,PAUSE_OUTER
    DJNZ R5,PAUSE_REPEAT
    RET

PHASES:
    DB 05h,06h,0Ah,09h

; Outer loops, inner loops. Product decreases smoothly from 1020 to 125.
SPEED_TABLE:
    DB 04h,0FFh, 04h,0E8h, 04h,0D3h, 04h,0C0h
    DB 03h,0E9h, 03h,0D4h, 03h,0C0h, 03h,0AFh
    DB 02h,0EFh, 02h,0D9h, 02h,0C6h, 02h,0B4h
    DB 02h,0A3h, 02h,094h, 02h,087h, 01h,0F5h
    DB 01h,0DFh, 01h,0CBh, 01h,0B8h, 01h,0A7h
    DB 01h,098h, 01h,08Ah, 01h,07Dh

; Warm-up is quicker; each numbered speed stays long enough to judge motion.
DWELL_TABLE:
    DB 020h,020h,020h,020h,020h,020h,020h,020h,020h,020h
    DB 040h,040h,040h,040h,040h
    DB 0F0h,0F0h,0F0h,0F0h,0F0h,0F0h,0F0h,0F0h

; Dash while accelerating through stages 0..14, then levels 1..5.
; Level 5 uses the former fine level 8 speed.
; Segment bits a..g are active-low; the decimal point stays off.
LEVEL_CODES:
    DB 0BFh,0BFh,0BFh,0BFh,0BFh,0BFh,0BFh,0BFh
    DB 0BFh,0BFh,0BFh,0BFh,0BFh,0BFh,0BFh
    DB 0F9h,0F9h,0A4h,0A4h,0B0h,0B0h,099h,092h

END
