import { Contract } from '@algorandfoundation/algorand-typescript'

export class Distributor extends Contract {
  public hello(name: string): string {
    return `Hello, ${name}`
  }
}
