# Roadmap: building the SO-101 robot arm

Last updated: 2027-01-01

**Now:** stage 1 of 6. **Goal:** an arm that picks up an object, around mid-April 2027.

Dates are targets at 4-6 hours a week, not deadlines. A stage is finished when its "Done when" is true, not when its date arrives.
To tick a box, change `[ ]` to `[x]`.

| Stage | Target | Buy | Status |
|---|---|---|---|
| 1. Electricity | Dec 24 - Jan 10 | Multimeter, small parts | **In progress** |
| 2. Motors and gears | Jan 11 - 31 | 1 motor, control board, 5V 4A supply | |
| 3. Joints and links | Feb 1 - 14 | Nothing | |
| 4. Movement math | Feb 15 - Mar 7 | Nothing | |
| 5. The real build | Mar 8 - Apr 4 | 5 more motors, printing | |
| 6. Make it useful | Apr 5 - 18 | Nothing | |

## Stage 1: Electricity

**On screen (Circuit Lab)**

- [x] Volts, amps, ohms and Ohm's law
- [x] Resistor and LED loop: predict, measure, compare
- [x] Series and parallel resistors
- [x] Ammeter goes in the loop, never across a power source
- [x] Watts and why parts burn
- [x] Fix Ex5 with a shared ground wire
- [x] Two AA batteries in series with a voltmeter, without a short circuit (circuit "Two series AA batteries and voltmeter")
- [x] Explain in my own words where the servo's 10V came from

**Real parts**

- [ ] Buy a multimeter (fuses on both current sockets)
- [x] Order small parts: ELEGOO UNO R3 Super Starter Kit, $60 CAD (ordered 2026-12-31, due about 2027-01-04)
- [ ] Check the kit against its parts list when it arrives
- [ ] Measure a battery's voltage and a resistor's ohms
- [ ] Build the LED loop and compare its volts and amps with my prediction

**Notes**

- [ ] Answer the questions in `notes/01-inside-an-led.md`
- [ ] Write up the mistakes: ammeter across the resistor, ammeter across the supply, GND joined to +, batteries shorted

**Done when:** I can predict a real circuit's current, measure it safely, and explain any difference.

## Topic tests (in Test Exam)

One test per topic: 20 questions in 15 minutes, half theory and half calculations. Tick a topic when I've taken its test and reviewed my mistakes.

- [ ] 1. Volts, amps, ohms (ready to take)
- [ ] 2. Series and parallel
- [ ] 3. Kirchhoff's laws
- [ ] 4. Power and heat
- [ ] 5. LEDs
- [ ] 6. Meters and short circuits (ready to take)
- [ ] 7. Supplies and shared ground (ready to take)
- [ ] 8. Fuses
- [ ] 9. Wires and voltage drop (after I've practised wire resistance)
- [ ] 10. The arm's wiring

Voltage dividers and AC get a test after their lessons.

## Electronics course (alongside the stages)

The electronics areas a mechatronics program usually covers, at a beginner level. Added 2026-12-30.
One lesson each to start: predict, check, then write one line of notes. This does not delay ordering parts.

- [ ] **1. Circuit analysis**
  - [x] Kirchhoff's current and voltage laws (solved a mixed series and parallel circuit on paper, 2026-12-30)
  - [ ] **Up next:** voltage drop. Why a battery's volts sag when motors are added
  - [ ] Resistivity: work out a wire's resistance from its length and thickness (R = ρ × L ÷ A), then the volts it loses (introduced 2026-12-31, not practised yet)
  - [ ] Voltage dividers and the potentiometer. How a basic servo senses its angle
  - [ ] AC: RMS, peak and frequency, and how a supply turns it into DC (introduced, not practised yet)
  - [ ] Short test on area 1
- [ ] **2. Electronic parts:** capacitors, diodes, transistors as switches, op-amps
- [ ] **3. Digital electronics:** binary, logic gates, memory, timing
- [ ] **4. Microcontrollers:** inputs and outputs, PWM, sending data between devices
- [ ] **5. Sensors:** position, force and temperature, turning a voltage into a number, noise
- [ ] **6. Motors and drives:** DC, stepper and servo motors, H-bridges (with stage 2)
- [ ] **7. Power electronics:** batteries and watt-hours, voltage converters, heat, protection
- [ ] **8. Control systems:** feedback and PID (with stage 2, once a motor is moving)

**Done when:** I can explain each area in my own words and point to where the arm uses it, or say that it doesn't.

## Stage 2: Motors and gears

- [ ] Order 1 motor, the control board and the supply (early January, shipping can be slow)
- [ ] Learn torque, speed, gear ratios and stall current
- [ ] Before plugging in: check the supply's voltage and polarity with the multimeter
- [ ] Move the motor and read its position back
- [ ] Compare its current when it is free and when it is lifting something

**Done when:** one motor moves where I tell it to, and I can explain what the gears trade away.
**Then decide:** order the other five motors only if this one works.

## Stage 3: Joints and links

- [ ] Learn degrees of freedom and leverage
- [ ] Build a two-joint cardboard arm
- [ ] Work out why the shoulder motor works harder than the wrist motor

**Done when:** I can say how much a joint has to lift when the arm is stretched out.

## Stage 4: Movement math

- [ ] Joint angles to hand position, in Python
- [ ] Hand position to joint angles, in Python
- [ ] Test both on the cardboard arm with a ruler
- [ ] Take the makerspace's 3D printing training (book it in February)

**Done when:** I pick a point and the arm's hand lands near it.

## Stage 5: The real build

- [ ] Order the five other motors
- [ ] Print the frame
- [ ] Set up and test each motor before it goes in
- [ ] Assemble and test one joint at a time
- [ ] Calibrate the whole arm

**Done when:** all six motors move safely together.

## Stage 6: Make it useful

- [ ] Smooth out the movement
- [ ] Pick up an object 20 times and record the success rate
- [ ] Write the article, including the failures and where AI helped

**Done when:** I have a success rate out of 20 and know why the misses happened.
