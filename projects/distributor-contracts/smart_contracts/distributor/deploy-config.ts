import { AlgorandClient } from '@algorandfoundation/algokit-utils'
import { AccessReference } from '@algorandfoundation/algokit-utils/types/app-manager'
import algosdk, { makeBasicAccountTransactionSigner } from 'algosdk'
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

  const { assetId } = await algorand.send.assetCreate({
    sender: deployer.addr,
    total: 1_000_000n,
    decimals: 6,
    assetName: 'TestAsset',
    unitName: 'TST',
  })

  await algorand.send.payment({
    amount: (5).algo(),
    sender: deployer.addr,
    receiver: appClient.appAddress,
  })

  await appClient.send.optin({
    args: { asset: assetId },
    extraFee: (1000).microAlgo(),
  })

  const receiverPerAppCall = 7
  const appCalls = 15

  const accounts = new Array(receiverPerAppCall * appCalls).fill(0).map(() => algosdk.generateAccount())

  await Promise.all(
    accounts.map(async (account) =>
      appClient
        .newGroup()
        .addTransaction(
          await algorand.createTransaction.payment({
            sender: deployer.addr,
            signer: makeBasicAccountTransactionSigner(account),
            receiver: account.addr,
            amount: (0.201).algo(),
          }),
        )
        .addTransaction(
          await algorand.createTransaction.assetTransfer({
            sender: account.addr,
            receiver: account.addr,
            assetId: assetId,
            amount: 0n,
          }),
          makeBasicAccountTransactionSigner(account),
        )
        .send(),
    ),
  )

  const allDestinations: [string, bigint][] = accounts.map((account) => [account.addr.toString(), 1n])

  let builder: DistributorComposer<any> = await appClient.newGroup().addTransaction(
    await algorand.createTransaction.assetTransfer({
      sender: deployer.addr,
      receiver: appClient.appAddress,
      assetId: assetId,
      amount: BigInt(accounts.length),
    }),
  )

  for (const destinations of chunk(allDestinations, receiverPerAppCall)) {
    const accessReferences: AccessReference[] = [
      ...destinations.flatMap((destination) => ({ holding: { assetId, address: destination[0] } })),
    ]
    // console.log({ l: accessReferences.length })
    // console.log(accessReferences)
    builder = builder.sendAsset({
      args: { destinations },
      accessReferences,
      extraFee: (destinations.length * 1000).microAlgo(),
    })
  }

  const { txIds } = await builder.send({ populateAppCallResources: false, coverAppCallInnerTransactionFees: false })
  console.log(...txIds)
}

function chunk(array: any[], size: number) {
  const chunkedArr = []
  for (let i = 0; i < array.length; i += size) {
    chunkedArr.push(array.slice(i, i + size))
  }
  return chunkedArr
}
