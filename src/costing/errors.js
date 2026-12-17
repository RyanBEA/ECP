// House details that are not a valid combination of the five choices: a programming error, since
// a screen builds them only from complete answers.
export class InvalidHouseDetailsError extends Error {
  constructor(message) {
    super(message)
    this.name = 'InvalidHouseDetailsError'
  }
}
