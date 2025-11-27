import { AlgorandClient } from '@algorandfoundation/algokit-utils'
import algosdk from 'algosdk'
import { DistributorComposer, DistributorFactory } from '../artifacts/distributor/DistributorClient'

// Below is a showcase of various deployment options you can use in TypeScript Client
export async function deploy() {
  console.log('=== Deploying Distributor ===')

  const algorand = AlgorandClient.fromEnvironment()
  const deployer = await algorand.account.fromEnvironment('DEPLOYER')

  const factory = algorand.client.getTypedAppFactory(DistributorFactory, {
    defaultSender: deployer.addr,
  })

  const { appClient, result } = await factory.deploy({ onUpdate: 'append', onSchemaBreak: 'append' })

  // If app was just created fund the app account
  // if (['create', 'replace'].includes(result.operationPerformed)) {
  await algorand.send.payment({
    amount: (5).algo(),
    sender: deployer.addr,
    receiver: appClient.appAddress,
  })
  // }

  const accounts = new Array(256).fill(0).map(() => algosdk.generateAccount())
  const allDestinations: [string, bigint][] = accounts.map((account) => [account.addr.toString(), 100_000n])

  let builder: DistributorComposer<any> = await appClient.newGroup()

  for (const destinations of chunk(allDestinations, 16)) {
    builder = builder.sendAlgo({
      args: { destinations },
      accessReferences: destinations.map((destination) => ({ address: destination[0] })),
      extraFee: (destinations.length * 1000).microAlgo(),
    })
  }

  const {
    simulateResponse: {
      txnGroups: [{ appBudgetConsumed }],
    },
  } = await builder.simulate()

  console.log({ appBudgetConsumed })

  const { txIds } = await builder.send({ populateAppCallResources: false })
  console.log(...txIds)
}

function chunk(array: any[], size: number) {
  const chunkedArr = []
  for (let i = 0; i < array.length; i += size) {
    chunkedArr.push(array.slice(i, i + size))
  }
  return chunkedArr
}
